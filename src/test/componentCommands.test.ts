import * as assert from "node:assert";
import * as vscode from "vscode";
import { registerCommands } from "../commandRegistration";
import { Command } from "../commands";

suite("Component version actions", () => {
  const restores: Array<() => void> = [];
  function mock(target: object, key: string, value: unknown) {
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    Object.defineProperty(target, key, { configurable: true, value });
    restores.push(() => {
      if (descriptor) Object.defineProperty(target, key, descriptor);
    });
  }
  teardown(() => {
    for (const restore of restores.reverse()) restore();
    restores.length = 0;
  });

  for (const component of ["skill", "canvas"] as const) {
    const manage = component === "skill" ? Command.ManageSkill : Command.ManageCanvas;
    const install = component === "skill" ? Command.EnableSkill : Command.InstallCanvas;
    const installingKey = `agendo.${component}Installing`;

    test(`${component}: the manager opens with local status and no remote check`, async () => {
      const callbacks = new Map<string, () => Promise<void>>();
      const checked: Array<boolean | undefined> = [];
      let mutations = 0;
      const manager = {
        getStatus: async (check?: boolean) => {
          checked.push(check);
          return {
            installed: true,
            installedVersion: "3.0.0",
            bundledVersion: "1.0.0",
            updateAvailable: false,
          };
        },
        install: async () => {
          mutations++;
        },
      };
      mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      });
      mock(
        vscode.window,
        "showQuickPick",
        async (
          _items: Array<{ label: string; detail?: string; action: string }>,
          options?: { title?: string },
        ) => {
          assert.ok(options?.title?.includes("installed v3.0.0"));
          assert.ok(options?.title?.includes("bundled v1.0.0"));
          assert.ok(!options?.title?.includes("source"));
          return undefined;
        },
      );
      registerCommands(
        { subscriptions: [] } as never,
        { skill: manager, canvas: manager } as never,
      );
      await callbacks.get(manage)?.();
      assert.deepStrictEqual(checked, [undefined]);
      assert.strictEqual(mutations, 0);
    });

    test(`${component}: the picker offers only the bundled version`, async () => {
      const callbacks = new Map<string, () => Promise<void>>();
      const executed: string[] = [];
      const manager = {
        getStatus: async () => ({
          installed: true,
          installedVersion: "1.0.0",
          bundledVersion: "1.0.0",
          updateAvailable: false,
        }),
        install: async () => {},
      };
      mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      });
      mock(vscode.commands, "executeCommand", async (id: string) => {
        executed.push(id);
      });
      mock(vscode.window, "showQuickPick", async (items: Array<{ action: string }>) => items[0]);
      registerCommands(
        { subscriptions: [] } as never,
        { skill: manager, canvas: manager } as never,
      );
      await callbacks.get(manage)?.();
      assert.deepStrictEqual(executed, [install]);
    });

    test(`${component}: explicit bundled replacement proceeds without a remote check`, async () => {
      const callbacks = new Map<string, () => Promise<void>>();
      const checked: Array<boolean | undefined> = [];
      const info: string[] = [];
      const errors: string[] = [];
      const contextKeys: string[] = [];
      let mutations = 0;
      const installPath =
        component === "canvas" ? "/temporary/copilot/extensions/agendo-work-session" : undefined;
      const manager = {
        ...(installPath ? { getInstallPath: () => installPath } : {}),
        getStatus: async (check?: boolean) => {
          checked.push(check);
          return {
            installed: true,
            installedVersion: "3.0.0",
            bundledVersion: "1.0.0",
            updateAvailable: false,
          };
        },
        install: async () => {
          mutations++;
        },
      };
      mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      });
      mock(vscode.window, "showInformationMessage", async (text: string) => {
        info.push(text);
      });
      let confirmationText = "";
      mock(vscode.window, "showWarningMessage", async (...args: unknown[]) => {
        confirmationText = String(args[0]);
        return args[2];
      });
      mock(vscode.window, "showErrorMessage", async (text: string) => {
        errors.push(text);
      });
      const busy = {
        run: async (_label: string, fn: () => Promise<void>, key?: string) => {
          contextKeys.push(key ?? "");
          return fn();
        },
      };
      registerCommands(
        { subscriptions: [] } as never,
        {
          skill: manager,
          canvas: manager,
          busy,
        } as never,
      );
      await callbacks.get(install)?.();
      assert.strictEqual(mutations, 1);
      if (component === "canvas") {
        assert.match(confirmationText, /\/temporary\/copilot\/extensions\/agendo-work-session/);
        assert.match(confirmationText, /Copilot may execute files/);
      } else {
        assert.strictEqual(confirmationText, "");
      }
      assert.deepStrictEqual(contextKeys, [installingKey]);
      // The bundled path must never ask for a remote source check.
      assert.ok(
        checked.every((check) => !check),
        "bundled path requested a remote source check",
      );
      assert.deepStrictEqual(errors, []);
      assert.match(info[0] ?? "", /replaced: installed v3\.0\.0 → bundled v1\.0\.0/);
    });

    test(`${component}: cancelled bundled installation does not write`, async function () {
      if (component !== "canvas") this.skip();
      const callbacks = new Map<string, () => Promise<void>>();
      let mutations = 0;
      const manager = {
        getInstallPath: () => "/temporary/copilot/extensions/agendo-work-session",
        getStatus: async () => ({
          installed: true,
          installedVersion: "3.0.0",
          bundledVersion: "1.0.0",
          updateAvailable: false,
        }),
        install: async () => {
          mutations++;
        },
      };
      mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      });
      mock(vscode.window, "showWarningMessage", async () => undefined);
      registerCommands(
        { subscriptions: [] } as never,
        { skill: manager, canvas: manager, busy: { run: async (_label: string, fn: () => Promise<void>) => fn() } } as never,
      );
      await callbacks.get(install)?.();
      assert.strictEqual(mutations, 0);
    });

    test(`${component}: retired source-update commands are not registered`, async () => {
      const registered: string[] = [];
      const manager = {
        getStatus: async () => ({
          installed: true,
          installedVersion: "1.0.0",
          bundledVersion: "1.0.0",
          updateAvailable: false,
        }),
        install: async () => {},
      };
      mock(vscode.commands, "registerCommand", (id: string) => {
        registered.push(id);
        return new vscode.Disposable(() => {});
      });
      registerCommands(
        { subscriptions: [] } as never,
        { skill: manager, canvas: manager } as never,
      );
      for (const retired of [
        "agendo.updateSkill",
        "agendo.updateCanvas",
        "agendo.skillUpdating",
        "agendo.canvasUpdating",
      ]) {
        assert.ok(!registered.includes(retired), `${retired} must not be registered`);
      }
    });
  }
});
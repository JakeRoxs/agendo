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
    const update = component === "skill" ? Command.UpdateSkill : Command.UpdateCanvas;
    const installingKey = `agendo.${component}Installing`;
    const updatingKey = `agendo.${component}Updating`;

    test(`${component}: source is not checked before picker and cancel is harmless`, async () => {
      const callbacks = new Map<string, () => Promise<void>>();
      const checked: boolean[] = [];
      let mutations = 0;
      const manager = {
        getStatus: async (check = false) => {
          checked.push(check);
          return {
            installed: true,
            installedVersion: "3.0.0",
            bundledVersion: "1.0.0",
            updateAvailable: false,
            sourceUrl: "https://raw.githubusercontent.com/example/repo/main/component",
            sourceVersion: check ? "2.0.0" : undefined,
          };
        },
        install: async () => {
          mutations++;
        },
        updateFromSource: async () => {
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
          assert.ok(options?.title?.includes("source not checked"));
          return undefined;
        },
      );
      registerCommands(
        { subscriptions: [] } as never,
        { skill: manager, canvas: manager } as never,
      );
      await callbacks.get(manage)?.();
      assert.deepStrictEqual(checked, [false]);
      assert.strictEqual(mutations, 0);
    });

    test(`${component}: configured source check is explicit and writes no files`, async () => {
      const callbacks = new Map<string, () => Promise<void>>();
      const checked: boolean[] = [];
      let mutations = 0;
      const info: string[] = [];
      const manager = {
        getStatus: async (check = false) => {
          checked.push(check);
          return {
            installed: true,
            installedVersion: "1.0.0",
            bundledVersion: "1.0.0",
            updateAvailable: false,
            sourceVersion: check ? "2.0.0" : undefined,
          };
        },
        install: async () => {
          mutations++;
        },
        updateFromSource: async () => {
          mutations++;
        },
      };
      mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      });
      mock(vscode.window, "showQuickPick", async (items: Array<{ action: string }>) =>
        items.find((item) => item.action === "check"),
      );
      mock(vscode.window, "showInformationMessage", async (text: string) => {
        info.push(text);
      });
      registerCommands(
        { subscriptions: [] } as never,
        { skill: manager, canvas: manager } as never,
      );
      await callbacks.get(manage)?.();
      assert.deepStrictEqual(checked, [false, true]);
      assert.strictEqual(mutations, 0);
      assert.match(info[0] ?? "", /configured source reports v2\.0\.0; no files were changed/);
    });

    test(`${component}: explicit bundled replacement proceeds without a remote check`, async () => {
      const callbacks = new Map<string, () => Promise<void>>();
      const checked: Array<boolean | undefined> = [];
      const info: string[] = [];
      const errors: string[] = [];
      const contextKeys: string[] = [];
      let mutations = 0;
      const installPath = component === "canvas" ? "/temporary/copilot/extensions/agendo-work-session" : undefined;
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
      // The bundled path must never pass checkSource=true to getStatus.
      assert.ok(
        checked.every((check) => !check),
        "bundled path checked the remote source",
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

    test(`${component}: explicit source update re-checks and reports the source version`, async () => {
      const callbacks = new Map<string, () => Promise<void>>();
      const info: string[] = [];
      const errors: string[] = [];
      const contextKeys: string[] = [];
      const sourceUrl = "https://raw.githubusercontent.com/example/repo/main/component";
      let mutations = 0;
      const manager = {
        getStatus: async (check = false) => ({
          installed: true,
          installedVersion: check ? "3.0.0" : "2.0.0",
          bundledVersion: "1.0.0",
          updateAvailable: false,
          sourceUrl,
          ...(check ? { sourceVersion: "2.0.0" } : {}),
        }),
        install: async () => {
          mutations++;
        },
        updateFromSource: async () => {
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
      await callbacks.get(update)?.();
      assert.strictEqual(mutations, 1);
      assert.deepStrictEqual(contextKeys, [updatingKey]);
      assert.deepStrictEqual(errors, []);
      assert.strictEqual(
        info[0],
        `Agendo ${component} replaced: installed v3.0.0 → verified source v2.0.0.`,
      );
    });

    test(`${component}: source error aborts the update without writes`, async () => {
      const callbacks = new Map<string, () => Promise<void>>();
      const errors: string[] = [];
      let mutations = 0;
      const manager = {
        getStatus: async () => ({
          installed: true,
          installedVersion: "3.0.0",
          bundledVersion: "1.0.0",
          updateAvailable: false,
          sourceUrl: "https://raw.githubusercontent.com/example/repo/main/component",
          sourceError: "Source version unavailable; check the URL and connection",
        }),
        install: async () => {
          mutations++;
        },
        updateFromSource: async () => {
          mutations++;
        },
      };
      mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      });
      mock(vscode.window, "showErrorMessage", async (text: string) => {
        errors.push(text);
      });
      const busy = {
        run: async (_label: string, fn: () => Promise<void>) => fn(),
      };
      registerCommands(
        { subscriptions: [] } as never,
        {
          skill: manager,
          canvas: manager,
          busy,
        } as never,
      );
      await callbacks.get(update)?.();
      assert.strictEqual(mutations, 0, "source error must not write");
      assert.match(
        errors[0] ?? "",
        new RegExp(`Failed to update ${component}: Error: Source version unavailable`),
      );
    });
  }
});

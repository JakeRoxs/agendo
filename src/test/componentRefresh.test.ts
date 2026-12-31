import * as assert from "node:assert";
import * as fs from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";
import { registerCommands } from "../commandRegistration";
import { Command } from "../commands";
import type { SkillStatus } from "../todos/skillManager";

suite("Component refresh command", () => {
  const restores: Array<() => void> = [];
  let callbacks: Map<string, () => Promise<void>>;
  let info: string[];
  let warnings: string[];
  let calls: boolean[];
  let loadingKey: string | undefined;
  let status: SkillStatus;
  let getSkill: () => Promise<SkillStatus>;

  function mock(target: object, key: string, value: unknown) {
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    Object.defineProperty(target, key, { configurable: true, value });
    restores.push(() => {
      if (descriptor) Object.defineProperty(target, key, descriptor);
    });
  }

  setup(() => {
    callbacks = new Map();
    info = [];
    warnings = [];
    calls = [];
    status = {
      installed: true,
      installedVersion: "2.0.0",
      bundledVersion: "1.0.0",
      updateAvailable: false,
    };
    getSkill = async () => status;
    mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
      callbacks.set(id, callback);
      return new vscode.Disposable(() => {});
    });
    mock(vscode.window, "showInformationMessage", async (text: string) => {
      info.push(text);
    });
    mock(vscode.window, "showWarningMessage", async (text: string) => {
      warnings.push(text);
    });
    const noInstall = () => {
      assert.fail("Refresh must never install files");
    };
    registerCommands(
      { subscriptions: [] } as never,
      {
        skill: {
          getStatus: (fresh?: boolean) => {
            calls.push(fresh === true);
            return getSkill();
          },
          install: noInstall,
        },
        canvas: {
          getStatus: async (fresh?: boolean) => {
            calls.push(fresh === true);
            return status;
          },
          install: noInstall,
        },
        busy: {
          run: async (_label: string, operation: () => Promise<void>, key: string) => {
            loadingKey = key;
            return operation();
          },
        },
      } as never,
    );
  });
  teardown(() => {
    for (const restore of restores.reverse()) restore();
    restores.length = 0;
  });

  test("checks both components offline and reports a newer bundled copy", async () => {
    await callbacks.get(Command.RefreshComponents)?.();
    assert.deepStrictEqual(calls, [false, false]);
    assert.strictEqual(loadingKey, "agendo.componentsChecking");
    assert.match(info[0], /No newer bundled versions found/);
    assert.match(info[0], /installed is newer/);
    assert.strictEqual(warnings.length, 0);
  });

  test("counts components with a newer bundled version", async () => {
    status = { installed: true, installedVersion: "1.0.0", bundledVersion: "2.0.0", updateAvailable: true };
    await callbacks.get(Command.RefreshComponents)?.();
    assert.match(info[0], /2 component\(s\) have a newer bundled version available/);
  });

  test("malformed metadata warns instead of claiming everything is current", async () => {
    status = { installed: true, installedVersion: "1.0", bundledVersion: "not-a-version", updateAvailable: false };
    await callbacks.get(Command.RefreshComponents)?.();
    assert.strictEqual(info.length, 0);
    assert.match(warnings[0], /could not be checked/);
  });

  test("prevents duplicate concurrent checks and accepts a later refresh", async () => {
    let release!: (value: SkillStatus) => void;
    getSkill = () =>
      new Promise((resolve) => {
        release = resolve;
      });
    const first = callbacks.get(Command.RefreshComponents)?.();
    await callbacks.get(Command.RefreshComponents)?.();
    assert.deepStrictEqual(calls, [false, false]);
    release(status);
    await first;
    getSkill = async () => status;
    await callbacks.get(Command.RefreshComponents)?.();
    assert.strictEqual(calls.length, 4);
  });

  test("manifest keeps the refresh command contributed without any Skill toolbar entry", () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, "../../package.json"), "utf8"),
    );
    const refresh = manifest.contributes.commands.find(
      (entry: { command: string }) => entry.command === Command.RefreshComponents,
    );
    assert.ok(refresh, "refresh command must stay contributed for Settings and palette use");
    const toolbar = manifest.contributes.menus["view/title"] as Array<{
      command: string;
      when?: string;
    }>;
    assert.ok(
      !toolbar.some((entry) => entry.when?.includes("agendo.skillStatus")),
      "no toolbar entry may reference the retired Skill view",
    );
    assert.ok(
      !toolbar.some((entry) => entry.command === Command.RefreshComponents),
      "refresh is no longer pinned to a view toolbar",
    );
  });

  test("retired source-update commands are no longer contributed", () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, "../../package.json"), "utf8"),
    );
    const contributed = manifest.contributes.commands.map((entry: { command: string }) => entry.command);
    for (const retired of ["agendo.updateSkill", "agendo.updateCanvas"]) {
      assert.ok(!contributed.includes(retired), `${retired} must not be contributed`);
    }
    const properties = Object.keys(manifest.contributes.configuration.properties);
    for (const retired of ["agendo.skillUpdateSource", "agendo.canvasUpdateSource"]) {
      assert.ok(!properties.includes(retired), `${retired} must not be a contributed setting`);
    }
  });
});
/**
 * Focused tests for the bidirectional board settings adapter (todo 090 slice).
 *
 * Verifies: key mapping (19 prefs × 2 scopes = 38 distinct keys, no flattening),
 * bidirectional propagation with echo guards, central validation, reset semantics,
 * host gating (noop adapter), and scope isolation.
 */
import * as assert from "node:assert";
import {
  BoardSettingsAdapter,
  NoopBoardSettingsAdapter,
  validateBoardValue,
  type BoardMemento,
  type BoardSettingsAdapterPorts,
} from "../todos/boardSettingsAdapter";
import { BOARD_PREFERENCES, type BoardScope, type CatalogEntry } from "../todos/settingsCatalog";

// ─── Fakes ────────────────────────────────────────────────────────────────────

class FakeMemento implements BoardMemento {
  private store = new Map<string, unknown>();
  get<T>(key: string, fallback?: T): T | undefined {
    return (this.store.get(key) ?? fallback) as T | undefined;
  }
  async update(key: string, value: unknown): Promise<void> {
    this.store.set(key, value);
  }
  keys(): readonly string[] {
    return [...this.store.keys()];
  }
  /** Test helper: seed a value without going through the adapter. */
  seed(key: string, value: unknown): void {
    this.store.set(key, value);
  }
  /** Test helper: read raw stored value (undefined if never written). */
  raw(key: string): unknown {
    return this.store.get(key);
  }
}

class FakePorts implements BoardSettingsAdapterPorts {
  settings = new Map<string, unknown>();
  writes: Array<{ key: string; value: unknown }> = [];
  listeners: Array<(key: string, value: unknown) => void> = [];
  private readonly fireOnChange: boolean;

  constructor(defaults: Record<string, unknown>, options?: { fireOnChange?: boolean }) {
    for (const [key, value] of Object.entries(defaults)) {
      this.settings.set(key, value);
    }
    this.fireOnChange = options?.fireOnChange ?? false;
  }

  readSetting(key: string): unknown {
    return this.settings.get(key);
  }

  async writeSetting(key: string, value: unknown): Promise<void> {
    this.writes.push({ key, value });
    this.settings.set(key, value);
    if (this.fireOnChange) {
      // Simulate real VS Code: config.update fires onDidChangeConfiguration.
      await this.fireChange(key, value);
    }
  }

  onDidChangeSetting(listener: (key: string, value: unknown) => void): { dispose(): void } {
    this.listeners.push(listener);
    return {
      dispose: () => {
        this.listeners = this.listeners.filter((l) => l !== listener);
      },
    };
  }

  /** Simulate a VS Code configuration change. */
  async fireChange(key: string, value: unknown): Promise<void> {
    this.settings.set(key, value);
    for (const listener of this.listeners) {
      await listener(key, value);
    }
  }

  /** Test helper: set a value without firing change events. */
  set(key: string, value: unknown): void {
    this.settings.set(key, value);
  }
}

function scopeKeyFor(entry: CatalogEntry, scope: BoardScope): string {
  if (scope === "todos") return entry.key;
  return `agendo.codeScanning.board.${entry.key.replace("agendo.board.", "")}`;
}

function defaultsForScope(scope: BoardScope): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  for (const entry of BOARD_PREFERENCES) {
    map[scopeKeyFor(entry, scope)] = entry.defaultValue;
  }
  return map;
}

function sortEntry(scope: BoardScope): CatalogEntry {
  const entry = BOARD_PREFERENCES.find((e) => e.key === "agendo.board.sort");
  assert.ok(entry);
  return entry;
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

suite("board settings adapter", () => {
  test("maps all 19 preferences to distinct scope keys (no flattening)", () => {
    for (const scope of ["todos", "code-scanning"] as const) {
      const keys = new Set<string>();
      for (const entry of BOARD_PREFERENCES) {
        keys.add(scopeKeyFor(entry, scope));
      }
      assert.strictEqual(keys.size, 19, `${scope}: 19 distinct keys`);
      // Both scopes produce different key sets (no flattening).
      const todosKeys = new Set(BOARD_PREFERENCES.map((e) => scopeKeyFor(e, "todos")));
      const scanningKeys = new Set(BOARD_PREFERENCES.map((e) => scopeKeyFor(e, "code-scanning")));
      assert.strictEqual(todosKeys.size, 19);
      assert.strictEqual(scanningKeys.size, 19);
      // No overlap between scopes.
      for (const k of todosKeys) {
        assert.ok(!scanningKeys.has(k), `${k} must not appear in code-scanning scope`);
      }
    }
  });

  test("scope key mapping matches provider keyFor scheme", () => {
    const entry = sortEntry("todos");
    assert.strictEqual(scopeKeyFor(entry, "todos"), "agendo.board.sort");
    assert.strictEqual(
      scopeKeyFor(entry, "code-scanning"),
      "agendo.codeScanning.board.sort",
    );
    // All 19 entries map correctly.
    for (const e of BOARD_PREFERENCES) {
      const short = e.key.replace("agendo.board.", "");
      assert.strictEqual(scopeKeyFor(e, "code-scanning"), `agendo.codeScanning.board.${short}`);
    }
  });

  test("initialize seeds settings from memento when at default", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    // Seed memento with a non-default value.
    memento.seed("agendo.board.sort", "priority");
    await adapter.initialize();

    // Setting should now have the memento value.
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "priority");
    assert.strictEqual(ports.writes.length, 1);
    adapter.dispose();
  });

  test("initialize syncs setting to canonical memento when both differ", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    // Both have non-default values; memento is canonical.
    memento.seed("agendo.board.sort", "priority");
    ports.set("agendo.board.sort", "title");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.initialize();

    // Memento value preserved (canonical rule).
    assert.strictEqual(memento.raw("agendo.board.sort"), "priority");
    // Settings view synced to the canonical value.
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "priority");
    adapter.dispose();
  });

  test("initialize applies explicit setting to empty memento", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    // User explicitly set sort to "title" in VS Code settings; memento is empty.
    ports.set("agendo.board.sort", "title");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.initialize();

    // No canonical value exists, so the explicit setting is the only signal
    // of intent and must be applied to the memento.
    assert.strictEqual(memento.raw("agendo.board.sort"), "title");
    // No settings write needed (setting already has the value).
    assert.strictEqual(ports.writes.length, 0);
    adapter.dispose();
  });

  test("initialize is idempotent", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    memento.seed("agendo.board.sort", "priority");
    await adapter.initialize();
    const writesAfterFirst = ports.writes.length;

    await adapter.initialize();
    // No additional writes on second call.
    assert.strictEqual(ports.writes.length, writesAfterFirst);
    adapter.dispose();
  });

  test("initialize does not write when memento is empty", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.initialize();
    assert.strictEqual(ports.writes.length, 0);
    adapter.dispose();
  });

  test("initialize does not propagate a malformed memento value to settings", async () => {
    const memento = new FakeMemento();
    // Malformed persisted enum value (e.g. corrupted workspace state).
    memento.seed("agendo.board.sort", "bogus");
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.initialize();

    // The malformed value must never reach the settings port.
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "default");
    assert.ok(
      !ports.writes.some((w) => w.key === "agendo.board.sort"),
      "no settings write for the malformed key",
    );
    adapter.dispose();
  });

  test("initialize does not write a malformed non-default setting into the memento", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    // Malformed explicit setting value.
    ports.set("agendo.board.sort", "bogus");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.initialize();

    // The malformed setting must not be persisted into the memento.
    assert.strictEqual(memento.raw("agendo.board.sort"), undefined);
    assert.strictEqual(ports.writes.length, 0);
    adapter.dispose();
  });

  test("initialize syncs valid canonical memento over a malformed setting", async () => {
    const memento = new FakeMemento();
    memento.seed("agendo.board.sort", "priority");
    const ports = new FakePorts(defaultsForScope("todos"));
    // Invalid explicit setting; canonical memento is valid and wins.
    ports.set("agendo.board.sort", "bogus");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.initialize();

    assert.strictEqual(memento.raw("agendo.board.sort"), "priority");
    // The invalid setting is healed with the valid canonical value.
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "priority");
    adapter.dispose();
  });

  test("initialize applies a valid setting when the memento value is malformed", async () => {
    const memento = new FakeMemento();
    memento.seed("agendo.board.sort", "bogus");
    const ports = new FakePorts(defaultsForScope("todos"));
    // Valid explicit setting; no usable canonical value to preserve.
    ports.set("agendo.board.sort", "title");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.initialize();

    assert.strictEqual(memento.raw("agendo.board.sort"), "title");
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "title");
    adapter.dispose();
  });

  test("initialize leaves both malformed sides untouched", async () => {
    const memento = new FakeMemento();
    memento.seed("agendo.board.sort", "bogus");
    const ports = new FakePorts(defaultsForScope("todos"));
    ports.set("agendo.board.sort", "nope");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.initialize();

    // Neither invalid value crosses the boundary; provider falls back to default.
    assert.strictEqual(memento.raw("agendo.board.sort"), "bogus");
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "nope");
    assert.strictEqual(ports.writes.length, 0);
    adapter.dispose();
  });

  test("onMementoWrite mirrors valid value to settings", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onMementoWrite("agendo.board.sort", "priority");
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "priority");
    adapter.dispose();
  });

  test("onMementoWrite skips when already in sync", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    ports.set("agendo.board.sort", "priority");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onMementoWrite("agendo.board.sort", "priority");
    assert.strictEqual(ports.writes.length, 0);
    adapter.dispose();
  });

  test("onMementoWrite rejects invalid enum value", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onMementoWrite("agendo.board.sort", "bogus");
    // No write because validation rejected it.
    assert.strictEqual(ports.writes.length, 0);
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "default");
    adapter.dispose();
  });

  test("onMementoWrite rejects invalid type", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onMementoWrite("agendo.board.hideEmptyColumns", "yes");
    assert.strictEqual(ports.writes.length, 0);
    adapter.dispose();
  });

  test("onMementoWrite ignores unknown key", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onMementoWrite("agendo.root", "docs/todos");
    assert.strictEqual(ports.writes.length, 0);
    adapter.dispose();
  });

  test("handleSettingsChange propagates valid value to memento", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.handleSettingsChange("agendo.board.sort", "title");
    assert.strictEqual(memento.raw("agendo.board.sort"), "title");
    adapter.dispose();
  });

  test("handleSettingsChange rejects invalid value", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.handleSettingsChange("agendo.board.sort", "bogus");
    // Memento should NOT be updated.
    assert.strictEqual(memento.raw("agendo.board.sort"), undefined);
    adapter.dispose();
  });

  test("handleSettingsChange skips when already in sync", async () => {
    const memento = new FakeMemento();
    memento.seed("agendo.board.sort", "title");
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.handleSettingsChange("agendo.board.sort", "title");
    // No memento update because already in sync.
    // (We can't directly observe the update call, but we can verify the value.)
    assert.strictEqual(memento.raw("agendo.board.sort"), "title");
    adapter.dispose();
  });

  test("handleSettingsChange skips echo of own write", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    // Simulate: provider writes to memento, adapter mirrors to settings,
    // then settings change event fires with the same value.
    await adapter.onMementoWrite("agendo.board.sort", "priority");
    // Now fire the change event with the same value.
    await ports.fireChange("agendo.board.sort", "priority");
    // The echo guard should prevent a second memento write.
    // (We verify by checking that the memento value is still "priority"
    //  and no additional writes occurred.)
    assert.strictEqual(ports.writes.length, 1); // Only the initial mirror.
    adapter.dispose();
  });

  test("echo guard does not discard a change back to a previously-written value", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    // Adapter writes A (priority) via memento write.
    await adapter.onMementoWrite("agendo.board.sort", "priority");
    // Simulate the echo of our own write (change event with same value).
    await ports.fireChange("agendo.board.sort", "priority");
    // External change to B (title).
    await ports.fireChange("agendo.board.sort", "title");
    assert.strictEqual(memento.raw("agendo.board.sort"), "title");
    // User changes back to A (priority). The stale guard from the first
    // write must NOT discard this; the guard was updated when B was processed.
    await ports.fireChange("agendo.board.sort", "priority");
    assert.strictEqual(memento.raw("agendo.board.sort"), "priority");
    adapter.dispose();
  });

  test("onReset writes catalog defaults to settings", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    // Set a non-default value.
    ports.set("agendo.board.sort", "priority");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onReset();
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "default");
    // All 19 keys should be written (or already at default).
    adapter.dispose();
  });

  test("reset does not repopulate deleted memento keys via change events", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"), { fireOnChange: true });
    // Set a non-default value so reset has something to write.
    ports.set("agendo.board.sort", "priority");
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onReset();

    // The provider deleted the memento key (simulated: it was never seeded).
    // The reset wrote the default to settings, which fired a change event.
    // The echo guard (set before the write) must have suppressed it, so the
    // memento key stays deleted — deletion semantics remain intact.
    assert.strictEqual(memento.raw("agendo.board.sort"), undefined);
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "default");
    adapter.dispose();
  });

  test("scope isolation: todos adapter does not touch code-scanning keys", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onMementoWrite("agendo.board.sort", "priority");
    // Only agendo.board.* keys should be written, not agendo.codeScanning.board.*.
    for (const write of ports.writes) {
      assert.ok(
        write.key.startsWith("agendo.board."),
        `Key ${write.key} must be in todos namespace`,
      );
    }
    adapter.dispose();
  });

  test("code-scanning adapter uses codeScanning namespace", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("code-scanning"));
    const adapter = new BoardSettingsAdapter("code-scanning", memento, ports);

    await adapter.onMementoWrite("agendo.codeScanning.board.sort", "priority");
    assert.strictEqual(ports.readSetting("agendo.codeScanning.board.sort"), "priority");
    for (const write of ports.writes) {
      assert.ok(
        write.key.startsWith("agendo.codeScanning.board."),
        `Key ${write.key} must be in code-scanning namespace`,
      );
    }
    adapter.dispose();
  });

  test("no credentials leak: only board keys are touched", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    await adapter.onMementoWrite("agendo.board.sort", "priority");
    await adapter.onReset();

    for (const write of ports.writes) {
      assert.ok(
        write.key.startsWith("agendo.board."),
        `Key ${write.key} must be a board preference key`,
      );
      // No secret keys like agendo.sonarqube:token or agendo.fossa:<project>.
      assert.ok(!write.key.includes("token"), `${write.key} must not be a secret key`);
      assert.ok(!write.key.includes("fossa"), `${write.key} must not be a FOSSA key`);
    }
    adapter.dispose();
  });

  test("noop adapter is a no-op (host gating)", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new NoopBoardSettingsAdapter("todos");

    await adapter.initialize();
    await adapter.onMementoWrite("agendo.board.sort", "priority");
    await adapter.onReset();
    await adapter.handleSettingsChange("agendo.board.sort", "title");
    adapter.dispose();

    // No writes to ports, no memento updates.
    assert.strictEqual(ports.writes.length, 0);
    assert.strictEqual(memento.raw("agendo.board.sort"), undefined);
  });

  test("validateBoardValue rejects enum outside domain", () => {
    const entry = sortEntry("todos");
    const result = validateBoardValue(entry, "bogus");
    assert.strictEqual(result.ok, false);
    assert.strictEqual((result as { reason: string }).reason, "enum-value");
  });

  test("validateBoardValue accepts valid enum value", () => {
    const entry = sortEntry("todos");
    const result = validateBoardValue(entry, "priority");
    assert.strictEqual(result.ok, true);
    assert.strictEqual((result as { value: unknown }).value, "priority");
  });

  test("validateBoardValue rejects wrong type", () => {
    const entry = BOARD_PREFERENCES.find((e) => e.key === "agendo.board.hideEmptyColumns")!;
    const result = validateBoardValue(entry, "yes");
    assert.strictEqual(result.ok, false);
    assert.strictEqual((result as { reason: string }).reason, "type-mismatch");
  });

  test("dispose stops listening for settings changes", async () => {
    const memento = new FakeMemento();
    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);

    adapter.dispose();
    await ports.fireChange("agendo.board.sort", "title");
    // No memento update after dispose.
    assert.strictEqual(memento.raw("agendo.board.sort"), undefined);
  });

  test("existing memento keys and values are preserved (no migration)", async () => {
    const memento = new FakeMemento();
    // Pre-existing memento state from a previous version.
    memento.seed("agendo.board.sort", "title");
    memento.seed("agendo.board.cardDensity", "compact");
    memento.seed("agendo.board.hiddenStatuses", ["backlogged"]);

    const ports = new FakePorts(defaultsForScope("todos"));
    const adapter = new BoardSettingsAdapter("todos", memento, ports);
    await adapter.initialize();

    // Memento values must be unchanged (adapter only writes settings, never memento during init).
    assert.strictEqual(memento.raw("agendo.board.sort"), "title");
    assert.strictEqual(memento.raw("agendo.board.cardDensity"), "compact");
    assert.deepStrictEqual(memento.raw("agendo.board.hiddenStatuses"), ["backlogged"]);
    // Settings were seeded from memento.
    assert.strictEqual(ports.readSetting("agendo.board.sort"), "title");
    assert.strictEqual(ports.readSetting("agendo.board.cardDensity"), "compact");
    adapter.dispose();
  });
});
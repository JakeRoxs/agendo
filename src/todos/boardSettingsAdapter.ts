/**
 * Bidirectional adapter between board preferences (runtime-canonical in the
 * workspace-state memento) and VS Code contributed settings (adapter view).
 *
 * The memento remains the source of truth. VS Code settings are a derived,
 * bidirectional projection: changes flow both ways, with the adapter guarding
 * against echo loops and invalid values. Each board scope (todos, code-scanning)
 * maps independently to its own namespace:
 *
 *   todos:         agendo.board.<pref>               ↔ agendo.board.<pref>
 *   code-scanning: agendo.codeScanning.board.<pref>   ↔ agendo.codeScanning.board.<pref>
 *
 * The adapter is host-gated: when the VS Code configuration API is unavailable
 * (rootless canvas), it degrades to a no-op and the memento remains canonical.
 */

import { BOARD_PREFERENCES, type BoardScope, type CatalogEntry } from "./settingsCatalog";

/**
 * Ports the adapter needs from the host. Injected so the adapter can be
 * exercised without activating the extension host or a real VS Code instance.
 */
export interface BoardSettingsAdapterPorts {
  /** Read the effective value of a contributed setting (including defaults). */
  readSetting(key: string): unknown;
  /** Write a contributed setting at workspace scope. */
  writeSetting(key: string, value: unknown): Promise<void>;
  /** Subscribe to configuration change events for agendo.* keys. */
  onDidChangeSetting(listener: (key: string, value: unknown) => void): { dispose(): void };
}

/** Minimal memento interface (structural subset of vscode.Memento). */
export interface BoardMemento {
  get<T>(key: string, fallback?: T): T | undefined;
  update(key: string, value: unknown): PromiseLike<void>;
  keys(): readonly string[];
}

/** Validation result for a single preference value. */
export type BoardValueValidation =
  | { ok: true; value: unknown }
  | { ok: false; reason: string };

/** Central validation using the catalog's declared type and enum domain. */
export function validateBoardValue(entry: CatalogEntry, value: unknown): BoardValueValidation {
  switch (entry.type) {
    case "boolean":
      return typeof value === "boolean" ? { ok: true, value } : { ok: false, reason: "type-mismatch" };
    case "string": {
      if (typeof value !== "string") return { ok: false, reason: "type-mismatch" };
      if (entry.enumValues && !entry.enumValues.includes(value)) {
        return { ok: false, reason: "enum-value" };
      }
      return { ok: true, value };
    }
    case "string[]":
      return Array.isArray(value) && value.every((v) => typeof v === "string")
        ? { ok: true, value }
        : { ok: false, reason: "type-mismatch" };
    case "object":
      return typeof value === "object" && value !== null && !Array.isArray(value)
        ? { ok: true, value }
        : { ok: false, reason: "type-mismatch" };
    default:
      return { ok: false, reason: "unknown-type" };
  }
}

/**
 * Common interface implemented by both the real adapter and the no-op stub.
 * The provider and extension wire either; the provider never needs to know
 * which it has.
 */
export interface BoardSettingsAdapterLike {
  readonly scope: BoardScope;
  initialize(): Promise<void>;
  onMementoWrite(key: string, value: unknown): Promise<void>;
  onReset(): Promise<void>;
  handleSettingsChange(key: string, value: unknown): Promise<void>;
  dispose(): void;
}

/**
 * Bidirectional adapter for one board scope. All 19 preferences map 1:1 between
 * the memento namespace and the VS Code contributed settings namespace.
 *
 * The scope-specific key (e.g. `agendo.codeScanning.board.sort`) is used for
 * both the settings key and the memento key, matching the provider's `keyFor()`
 * prefix scheme exactly.
 *
 * ## Startup reconciliation (initialize)
 *
 * The memento is canonical. At activation the adapter reconciles any divergence
 * between the canonical memento state and the derived settings view:
 *
 * 1. **Memento key absent or invalid (no usable canonical preference):** the
 *    user's explicit non-default VS Code setting is applied to the memento,
 *    but only if the setting value itself passes catalog validation. Nothing
 *    canonical exists to preserve, so the setting is the only signal of intent.
 * 2. **Memento key present and valid (canonical value exists):** the settings
 *    view is synced to the canonical value. The view must reflect canonical
 *    state; divergence is resolved in favour of the memento. An invalid
 *    setting is healed with the valid canonical value.
 * 3. **Values agree:** no-op.
 *
 * Both the memento and the settings are untrusted persisted state. Values are
 * validated against the catalog before crossing the adapter boundary; invalid
 * values are never written and fall back to the catalog default (the provider's
 * getters already implement this fallback for the memento side).
 *
 * Every settings write during init records the value in the echo guard so the
 * configuration-change event it triggers is suppressed.
 *
 * ## Echo guard lifecycle
 *
 * `lastWritten` tracks the last value the adapter wrote (or observed) for each
 * key. It is updated *before* the settings write so a synchronous change event
 * is suppressed immediately. It is also updated when an external change is
 * processed, so a subsequent change back to a previously-written value is not
 * discarded (A→B→A must propagate).
 */
export class BoardSettingsAdapter implements BoardSettingsAdapterLike {
  readonly scope: BoardScope;
  private readonly memento: BoardMemento;
  private readonly ports: BoardSettingsAdapterPorts;
  private readonly entries: readonly CatalogEntry[];
  private readonly keyToEntry = new Map<string, CatalogEntry>();
  private readonly subscription: { dispose(): void };
  /** Per-key echo guard: last value we wrote or observed for this key. */
  private readonly lastWritten = new Map<string, unknown>();
  private disposed = false;

  constructor(scope: BoardScope, memento: BoardMemento, ports: BoardSettingsAdapterPorts) {
    this.scope = scope;
    this.memento = memento;
    this.ports = ports;
    this.entries = BOARD_PREFERENCES;
    for (const entry of this.entries) {
      const key = this.scopeKeyFor(entry);
      this.keyToEntry.set(key, entry);
    }
    this.subscription = ports.onDidChangeSetting((key, value) => {
      void this.handleSettingsChange(key, value);
    });
  }

  /**
   * Deterministic startup reconciliation. See the class-level doc for the rule.
   * Idempotent: a second call finds values already in agreement and writes
   * nothing. Both the memento and the settings are untrusted persisted state;
   * values are validated against the catalog before crossing the boundary, and
   * invalid values fall back to the catalog default (the provider's getters
   * already implement this fallback for the memento side).
   */
  async initialize(): Promise<void> {
    if (this.disposed) return;
    for (const entry of this.entries) {
      const scopeKey = this.scopeKeyFor(entry);
      const rawMemento = this.memento.get(scopeKey);
      const settingValue = this.ports.readSetting(scopeKey);

      // A canonical value is usable only when defined and catalog-valid.
      const hasValidMemento =
        rawMemento !== undefined && validateBoardValue(entry, rawMemento).ok;

      if (hasValidMemento) {
        // Canonical value exists and is valid. Sync the settings view to it.
        // An invalid setting is healed with the valid canonical value.
        if (!deepEqual(settingValue, rawMemento)) {
          this.lastWritten.set(scopeKey, rawMemento);
          await this.ports.writeSetting(scopeKey, rawMemento);
        }
        continue;
      }

      // No usable canonical value. Honor the user's explicit non-default
      // setting only if it is itself catalog-valid; otherwise leave both sides
      // alone and let the provider fall back to the catalog default.
      const settingCheck = validateBoardValue(entry, settingValue);
      if (settingCheck.ok && !deepEqual(settingValue, entry.defaultValue)) {
        await this.memento.update(scopeKey, settingCheck.value);
      }
    }
  }

  /**
   * Called by the provider after a successful memento write. Mirrors the value
   * into the VS Code settings namespace, guarded against echo loops.
   */
  async onMementoWrite(key: string, value: unknown): Promise<void> {
    if (this.disposed) return;
    const entry = this.keyToEntry.get(key);
    if (!entry) return; // Not one of our 19 prefs.
    const scopeKey = this.scopeKeyFor(entry);
    const validation = validateBoardValue(entry, value);
    if (!validation.ok) return; // Invalid value: don't propagate.
    const current = this.ports.readSetting(scopeKey);
    if (deepEqual(current, validation.value)) return; // Already in sync.
    // Set the guard before the write so a synchronous change event is
    // suppressed immediately (prevents reset repopulating deleted keys).
    this.lastWritten.set(scopeKey, validation.value);
    await this.ports.writeSetting(scopeKey, validation.value);
  }

  /**
   * Called by the provider after resetBoardSettings (all keys deleted from
   * memento). Writes catalog defaults to settings since VS Code settings
   * cannot hold undefined. The guard is set before each write so the change
   * events fire suppressed and do not repopulate the deleted memento keys.
   */
  async onReset(): Promise<void> {
    if (this.disposed) return;
    for (const entry of this.entries) {
      const scopeKey = this.scopeKeyFor(entry);
      const defaultValue = entry.defaultValue;
      const current = this.ports.readSetting(scopeKey);
      if (!deepEqual(current, defaultValue)) {
        this.lastWritten.set(scopeKey, defaultValue);
        await this.ports.writeSetting(scopeKey, defaultValue);
      }
    }
  }

  /**
   * Handles a VS Code configuration change event. Validates the value against
   * the catalog and propagates to the memento when valid. The echo guard is
   * updated on every valid event so that a subsequent change back to a
   * previously-written value (A→B→A) is not discarded by a stale guard.
   */
  async handleSettingsChange(key: string, value: unknown): Promise<void> {
    if (this.disposed) return;
    const entry = this.keyToEntry.get(key);
    if (!entry) return; // Not one of our 19 prefs.

    // Echo guard: if this is the value we just wrote, skip.
    const lastWritten = this.lastWritten.get(key);
    if (lastWritten !== undefined && deepEqual(lastWritten, value)) return;

    const validation = validateBoardValue(entry, value);
    if (!validation.ok) return; // Invalid: don't propagate to memento.

    // Update the guard to the current setting state so a later change back
    // to this value is correctly identified as new (not an echo).
    this.lastWritten.set(key, value);

    const scopeKey = this.scopeKeyFor(entry);
    const currentMemento = this.memento.get(scopeKey);
    if (deepEqual(currentMemento, validation.value)) return; // Already in sync.

    await this.memento.update(scopeKey, validation.value);
  }

  /** Dispose the configuration listener. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.subscription.dispose();
    this.lastWritten.clear();
  }

  /**
   * Map a catalog entry to its scope-specific key, used for both the VS Code
   * settings key and the memento key. Matches the provider's `keyFor()` scheme.
   */
  private scopeKeyFor(entry: CatalogEntry): string {
    if (this.scope === "todos") return entry.key;
    const shortName = entry.key.replace("agendo.board.", "");
    return `agendo.codeScanning.board.${shortName}`;
  }
}

/**
 * No-op adapter for hosts without the VS Code configuration API (rootless
 * canvas). The memento remains canonical; settings are not projected.
 *
 * Every method is an intentional no-op that still satisfies the shared
 * `BoardSettingsAdapterLike` contract, so callers never need to know which
 * implementation they hold.
 */
export class NoopBoardSettingsAdapter implements BoardSettingsAdapterLike {
  readonly scope: BoardScope;
  constructor(scope: BoardScope) {
    this.scope = scope;
  }
  /** No settings namespace exists to reconcile against. */
  initialize(): Promise<void> {
    return Promise.resolve();
  }
  /** Nothing is mirrored back into the settings view. */
  onMementoWrite(_key: string, _value: unknown): Promise<void> {
    return Promise.resolve();
  }
  /** No settings view exists to reset to catalog defaults. */
  onReset(): Promise<void> {
    return Promise.resolve();
  }
  /** No configuration events are delivered in a rootless host. */
  handleSettingsChange(_key: string, _value: unknown): Promise<void> {
    return Promise.resolve();
  }
  /** No configuration listener was subscribed, so there is nothing to release. */
  dispose(): void {
    // Intentionally empty: this adapter holds no resources.
  }
}

/** Deep equality for JSON-serializable values (settings are JSON). */
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return a === b;
  if (typeof a !== typeof b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === "object" && typeof b === "object") {
    const ak = Object.keys(a as Record<string, unknown>);
    const bk = Object.keys(b as Record<string, unknown>);
    if (ak.length !== bk.length) return false;
    return ak.every((k) =>
      deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
    );
  }
  return false;
}
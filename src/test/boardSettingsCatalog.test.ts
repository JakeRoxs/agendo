/**
 * Structural drift-prevention tests for the shared settings catalog.
 *
 * These tests prove that `BoardViewProvider` sources its runtime keys,
 * defaults, and enum validation domains from `settingsCatalog.ts` rather
 * than maintaining parallel definitions. Drift is prevented structurally
 * (the provider imports the catalog constants), and these tests verify
 * the wiring is correct.
 */
import * as assert from "node:assert";
import * as vscode from "vscode";
import {
  BOARD_CARD_DENSITIES,
  BOARD_CARD_FIELDS,
  BOARD_SORTS,
  BOARD_TERMINAL_CARD_LIMITS,
  BoardViewProvider,
  buildBoardSnapshot,
} from "../todos/boardViewProvider";
import { FilterService } from "../todos/filterService";
import type { StatusService } from "../todos/statusService";
import {
  BOARD_DEFAULTS,
  BOARD_ENUM_TUPLES,
  BOARD_PREFERENCE_KEYS,
  BOARD_PREFERENCES,
} from "../todos/settingsCatalog";
import { buildFileName, parseTodo, type Todo } from "../todos/todoModel";
import type { TodoRepository } from "../todos/todoRepository";

function memoryState(): vscode.Memento {
  const values = new Map<string, unknown>();
  return {
    keys: () => [...values.keys()],
    get: <T>(key: string, fallback?: T) => (values.get(key) ?? fallback) as T,
    update: async (key: string, value: unknown) => {
      values.set(key, value);
    },
  };
}

function fixture(id: string, folder: string): Todo {
  const name = buildFileName(id, "pending", "p2", "example");
  const todo = parseTodo(vscode.Uri.file(`/tmp/${name}`), `---\n---\n# Example ${id}`, folder);
  assert.ok(todo);
  return todo;
}

function makeRepository(todos: Todo[]): TodoRepository {
  return {
    getTodos: () => todos,
    getDependencyGraph: () => ({ blockedBy: new Map(), blocking: new Map() }),
    onDidChange: () => new vscode.Disposable(() => {}),
  } as unknown as TodoRepository;
}

suite("board settings catalog wiring", () => {
  const regularTodo = fixture("001", "");
  const codeqlTodo = fixture("cql-001", "code-scanning/codeql");
  const allTodos = [regularTodo, codeqlTodo];

  test("provider enum tuples are the same objects as the catalog constants", () => {
    // Structural identity: the provider re-exports the catalog's tuples,
    // so there is exactly one runtime definition per enum domain.
    assert.strictEqual(BOARD_CARD_DENSITIES, BOARD_ENUM_TUPLES.cardDensity);
    assert.strictEqual(BOARD_SORTS, BOARD_ENUM_TUPLES.sort);
    assert.strictEqual(BOARD_TERMINAL_CARD_LIMITS, BOARD_ENUM_TUPLES.terminalCardLimit);
  });

  test("catalog has exactly 19 board preference entries matching the key map", () => {
    assert.strictEqual(BOARD_PREFERENCES.length, 19);
    const entryKeys = new Set(BOARD_PREFERENCES.map((e) => e.key));
    const mapKeys = new Set(Object.values(BOARD_PREFERENCE_KEYS));
    assert.deepStrictEqual([...entryKeys].sort(), [...mapKeys].sort());
  });

  test("every catalog entry's defaultValue matches the typed defaults record", () => {
    for (const entry of BOARD_PREFERENCES) {
      const shortName = entry.key.replace("agendo.board.", "");
      const expected = (BOARD_DEFAULTS as Record<string, unknown>)[shortName];
      assert.deepStrictEqual(
        entry.defaultValue,
        expected,
        `${entry.key} defaultValue must match BOARD_DEFAULTS.${shortName}`,
      );
    }
  });

  test("every catalog entry with enumValues references the typed tuple", () => {
    for (const entry of BOARD_PREFERENCES) {
      if (entry.enumValues === undefined) continue;
      const shortName = entry.key.replace("agendo.board.", "");
      const expected = (BOARD_ENUM_TUPLES as Record<string, readonly string[]>)[shortName];
      assert.deepStrictEqual(
        entry.enumValues,
        expected,
        `${entry.key} enumValues must match BOARD_ENUM_TUPLES.${shortName}`,
      );
    }
  });

  test("provider default snapshot matches catalog defaults", () => {
    const state = memoryState();
    const repo = makeRepository(allTodos);
    const filter = new FilterService(memoryState());
    const status = {} as unknown as StatusService;
    const board = new BoardViewProvider(repo, filter, status, state);
    try {
      const snapshot = board.getSnapshot();
      assert.strictEqual(snapshot.sort, BOARD_DEFAULTS.sort);
      assert.strictEqual(snapshot.cardDensity, BOARD_DEFAULTS.cardDensity);
      assert.strictEqual(snapshot.terminalCardLimit, BOARD_DEFAULTS.terminalCardLimit);
      assert.strictEqual(snapshot.hideEmptyColumns, BOARD_DEFAULTS.hideEmptyColumns);
      assert.strictEqual(snapshot.showMetadataLabels, BOARD_DEFAULTS.showMetadataLabels);
      assert.strictEqual(snapshot.grouping, BOARD_DEFAULTS.grouping);
      assert.deepStrictEqual(snapshot.columnSorts, BOARD_DEFAULTS.columnSorts);
      assert.deepStrictEqual(snapshot.wipLimits, BOARD_DEFAULTS.wipLimits);
      // hiddenCardFields default: createdAt and updatedAt are hidden
      const hiddenFields = snapshot.cardFields.filter((f) => !f.visible).map((f) => f.field);
      assert.deepStrictEqual(hiddenFields.sort(), [...BOARD_DEFAULTS.hiddenCardFields].sort());
    } finally {
      board.dispose();
    }
  });

  test("scope-specific key handling prefixes code-scanning keys correctly", () => {
    const state = memoryState();
    const repo = makeRepository(allTodos);
    const filter = new FilterService(memoryState());
    const status = {} as unknown as StatusService;

    const regularBoard = new BoardViewProvider(repo, filter, status, state);
    const scanningBoard = new BoardViewProvider(
      repo,
      filter,
      status,
      state,
      "code-scanning",
    );

    const regularKeyFor = (regularBoard as unknown as { keyFor: (k: string) => string }).keyFor;
    const scanningKeyFor = (scanningBoard as unknown as { keyFor: (k: string) => string }).keyFor;

    assert.strictEqual(regularKeyFor.call(regularBoard, BOARD_PREFERENCE_KEYS.sort), "agendo.board.sort");
    assert.strictEqual(
      scanningKeyFor.call(scanningBoard, BOARD_PREFERENCE_KEYS.sort),
      "agendo.codeScanning.board.sort",
    );
    assert.strictEqual(
      regularKeyFor.call(regularBoard, BOARD_PREFERENCE_KEYS.hiddenCardFields),
      "agendo.board.hiddenCardFields",
    );
    assert.strictEqual(
      scanningKeyFor.call(scanningBoard, BOARD_PREFERENCE_KEYS.hiddenCardFields),
      "agendo.codeScanning.board.hiddenCardFields",
    );
  });

  test("reset clears all 19 keys in the regular namespace", async () => {
    const state = memoryState();
    const repo = makeRepository(allTodos);
    const filter = new FilterService(memoryState());
    const status = {} as unknown as StatusService;
    const board = new BoardViewProvider(repo, filter, status, state);
    try {
      // Set a few preferences
      await board.handleCanvasMessage({ type: "setBoardSort", sort: "priority" });
      await board.handleCanvasMessage({ type: "setCardDensity", density: "compact" });
      await board.handleCanvasMessage({ type: "hideStatus", status: "cancelled" });
      assert.ok(state.get("agendo.board.sort") === "priority");
      assert.ok(state.get("agendo.board.cardDensity") === "compact");

      // Reset
      await board.handleCanvasMessage({ type: "resetBoardSettings" });

      // All regular-namespace keys should be cleared (set to undefined)
      for (const key of Object.values(BOARD_PREFERENCE_KEYS)) {
        assert.strictEqual(
          state.get(key),
          undefined,
          `${key} should be cleared after reset`,
        );
      }
      // No code-scanning keys should exist
      for (const key of Object.values(BOARD_PREFERENCE_KEYS)) {
        const scanningKey = `agendo.codeScanning.board.${key.replace("agendo.board.", "")}`;
        assert.strictEqual(state.get(scanningKey), undefined);
      }
    } finally {
      board.dispose();
    }
  });

  test("reset clears all 19 keys in the code-scanning namespace", async () => {
    const state = memoryState();
    const repo = makeRepository(allTodos);
    const filter = new FilterService(memoryState());
    const status = {} as unknown as StatusService;
    const board = new BoardViewProvider(repo, filter, status, state, "code-scanning");
    try {
      await board.handleCanvasMessage({ type: "setBoardSort", sort: "title" });
      await board.handleCanvasMessage({ type: "setCardDensity", density: "spacious" });
      assert.ok(state.get("agendo.codeScanning.board.sort") === "title");

      await board.handleCanvasMessage({ type: "resetBoardSettings" });

      for (const key of Object.values(BOARD_PREFERENCE_KEYS)) {
        const scanningKey = `agendo.codeScanning.board.${key.replace("agendo.board.", "")}`;
        assert.strictEqual(
          state.get(scanningKey),
          undefined,
          `${scanningKey} should be cleared after reset`,
        );
      }
    } finally {
      board.dispose();
    }
  });

  test("validation rejects values outside the catalog enum domain", async () => {
    const state = memoryState();
    const repo = makeRepository(allTodos);
    const filter = new FilterService(memoryState());
    const status = {} as unknown as StatusService;
    const board = new BoardViewProvider(repo, filter, status, state);
    try {
      // Valid value
      await board.handleCanvasMessage({ type: "setBoardSort", sort: "priority" });
      assert.strictEqual(state.get("agendo.board.sort"), "priority");

      // Invalid value outside the enum domain
      await board.handleCanvasMessage({ type: "setBoardSort", sort: "bogus" });
      assert.strictEqual(state.get("agendo.board.sort"), "priority"); // unchanged

      // Valid value again
      await board.handleCanvasMessage({ type: "setBoardSort", sort: "title" });
      assert.strictEqual(state.get("agendo.board.sort"), "title");
    } finally {
      board.dispose();
    }
  });

  test("buildBoardSnapshot uses catalog defaults without a provider instance", () => {
    const filter = new FilterService(memoryState());
    const repo = makeRepository(allTodos);
    const snapshot = buildBoardSnapshot(repo.getTodos(), repo.getDependencyGraph(), filter, "todos");
    assert.strictEqual(snapshot.sort, BOARD_DEFAULTS.sort);
    assert.strictEqual(snapshot.cardDensity, BOARD_DEFAULTS.cardDensity);
    assert.strictEqual(snapshot.terminalCardLimit, BOARD_DEFAULTS.terminalCardLimit);
    assert.strictEqual(snapshot.grouping, BOARD_DEFAULTS.grouping);
    assert.strictEqual(snapshot.hideEmptyColumns, BOARD_DEFAULTS.hideEmptyColumns);
    assert.strictEqual(snapshot.showMetadataLabels, BOARD_DEFAULTS.showMetadataLabels);
  });

  test("BOARD_CARD_FIELDS is a provider UI concern, not a catalog preference", () => {
    // BOARD_CARD_FIELDS defines the set of displayable card fields in the UI.
    // It is not a persisted preference and should not appear in the catalog.
    assert.ok(BOARD_CARD_FIELDS.length > 0);
    const catalogKeys = new Set(BOARD_PREFERENCES.map((e) => e.key));
    for (const field of BOARD_CARD_FIELDS) {
      assert.ok(
        !catalogKeys.has(`agendo.board.cardFields.${field}`),
        `${field} should not be a catalog preference key`,
      );
    }
  });
});
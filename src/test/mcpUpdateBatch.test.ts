import * as assert from "node:assert";
import * as crypto from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Regression coverage for PR 49 finding 4931848393: `update_todos` must isolate
 * operational write failures per item. Before the fix, a non-`CanvasError`
 * escaped the loop, discarded the results of already-applied items, and stopped
 * later items from running.
 *
 * The failure is triggered deterministically by a directory named like a todo
 * file, so `readFileSync` raises `EISDIR` without requiring chmod (the suite may
 * run as root, where permission-based failures would not fire).
 */

const loadModule = new Function("url", "return import(url)") as (url: string) => Promise<any>;

const CRITERION = "- [ ] First criterion\n";

const todoFile = (todosDir: string, id: string) => path.join(todosDir, `${id}-pending-p2-test.md`);

async function revisionOf(file: string) {
  const content = await fs.readFile(file, "utf8");
  return {
    content: crypto.createHash("sha256").update(content, "utf8").digest("hex"),
    path: file,
  };
}

suite("mcp update_todos batch isolation", () => {
  let server: any;
  let workspace: string;
  let todosDir: string;

  suiteSetup(async () => {
    server = await loadModule(
      pathToFileURL(path.resolve(__dirname, "../../resources/mcp/server.mjs")).href,
    );
  });

  setup(async () => {
    workspace = path.join(os.tmpdir(), `agendo-batch-${crypto.randomUUID()}`);
    todosDir = path.join(workspace, "docs", "todos");
    await fs.mkdir(todosDir, { recursive: true });
    for (const id of ["001", "003"]) {
      await fs.writeFile(
        todoFile(todosDir, id),
        `---\nstatus: pending\npriority: p2\n---\n\n# ${id}\n\n## Acceptance Criteria\n\n${CRITERION}`,
        "utf8",
      );
    }
    // A directory named like a todo file: `findTodoFile` matches it by name,
    // then `readFileSync` raises EISDIR.
    await fs.mkdir(todoFile(todosDir, "002"));
  });

  teardown(async () => {
    await fs.rm(workspace, { recursive: true, force: true });
  });

  test("an operational write failure is isolated to its item and does not abort the batch", async () => {
    const result = await server.updateTodosHandler(
      {
        items: [
          {
            todoId: "001",
            expectedRevision: await revisionOf(todoFile(todosDir, "001")),
            criteria: [{ criterionIndex: 0, met: true }],
          },
          {
            todoId: "002",
            // Never verified: readFileSync fails before the revision check.
            expectedRevision: {
              content: "0".repeat(64),
              path: todoFile(todosDir, "002"),
            },
            criteria: [{ criterionIndex: 0, met: true }],
          },
          {
            todoId: "003",
            expectedRevision: await revisionOf(todoFile(todosDir, "003")),
            criteria: [{ criterionIndex: 0, met: true }],
          },
        ],
      },
      workspace,
      "workspace",
    );

    assert.strictEqual(result.dryRun, false);
    assert.strictEqual(result.items.length, 3, "every requested ID returns an outcome");

    // The item before and after the failure both applied.
    for (const index of [0, 2]) {
      assert.strictEqual(result.items[index].todoId, index === 0 ? "001" : "003");
      assert.strictEqual(result.items[index].outcome, "applied");
    }

    // The failing item reports the stable code, not the raw domain error.
    const failure = result.items[1];
    assert.strictEqual(failure.todoId, "002");
    assert.strictEqual(failure.outcome, "failed");
    assert.strictEqual(failure.code, "update_failed");
    assert.match(
      failure.message,
      /^Operational failure while writing the todo; retry the batch\.( \(E[A-Z]{2,}\))?$/,
    );
    assert.doesNotMatch(failure.message, /illegal operation|ENOENT|EISDIR: /);
    assert.ok(!failure.message.includes(workspace), "no filesystem path leaks into the message");

    // Both successful writes persisted; the failed item's directory is untouched.
    for (const id of ["001", "003"]) {
      const content = await fs.readFile(todoFile(todosDir, id), "utf8");
      assert.match(content, /- \[x\] First criterion/);
    }
    const stat = await fs.stat(todoFile(todosDir, "002"));
    assert.ok(stat.isDirectory());
  });

  test("a dry run reports the same sanitized failure without writing", async () => {
    const result = await server.updateTodosHandler(
      {
        dryRun: true,
        items: [
          {
            todoId: "002",
            expectedRevision: {
              content: "0".repeat(64),
              path: todoFile(todosDir, "002"),
            },
            criteria: [{ criterionIndex: 0, met: true }],
          },
        ],
      },
      workspace,
      "workspace",
    );
    assert.strictEqual(result.dryRun, true);
    assert.strictEqual(result.items[0].code, "update_failed");
    assert.strictEqual(
      await fs.readFile(todoFile(todosDir, "001"), "utf8").then((c) => /- \[x\]/.test(c)),
      false,
      "dry run writes nothing",
    );
  });
});
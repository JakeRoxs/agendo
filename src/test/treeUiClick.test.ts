import * as assert from "node:assert";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { chromium, type Page } from "playwright";
import * as vscode from "vscode";

/**
 * Native TreeView pointer-click smoke test (todo 087).
 *
 * Runs inside the extension host against a VS Code instance launched by
 * `runTest.ts` phase B with `--remote-debugging-port`. Connects via CDP,
 * pointer-clicks the rendered Agendo tree row for the fixture todo, and
 * asserts the fixture Markdown opened in a visible text editor. Registered
 * only when AGENDO_UI_E2E=1 and a CDP port was provided.
 */

const uiE2EEnabled = process.env.AGENDO_UI_E2E === "1";
const cdpPort = process.env.AGENDO_UI_CDP_PORT;
const fixtureRoot = process.env.AGENDO_UI_FIXTURE_ROOT;

const fixtureRelative = path.join("docs", "todos", "001-pending-p2-example.md");
const fixtureBodyMarker = "Fixture todo used by the native TreeView pointer-click smoke test.";

async function captureFailureScreenshot(page: Page | undefined, name: string): Promise<void> {
  if (!page) {
    return;
  }
  try {
    const dir = path.resolve(__dirname, "../../reports/ui-failures");
    await fs.mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const target = path.join(dir, `${name}-${stamp}.png`);
    await page.screenshot({ path: target, fullPage: true });
  } catch (err) {
    console.error(`UI failure screenshot could not be captured: ${String(err)}`);
  }
}

/** Reveals the Todos view, falling back to the container command. */
async function revealTreeView(): Promise<void> {
  try {
    await vscode.commands.executeCommand("agendo.todos.focus");
  } catch {
    await vscode.commands.executeCommand("workbench.view.extension.agendo-container");
  }
}

if (uiE2EEnabled && cdpPort) {
  suite("native TreeView pointer click", () => {
    test("clicking the tree row opens the fixture todo in the editor", async function () {
      this.timeout(120_000);
      assert.ok(cdpPort, "AGENDO_UI_CDP_PORT must be provided by runTest.ts");
      assert.ok(fixtureRoot, "AGENDO_UI_FIXTURE_ROOT must be provided by runTest.ts");

      await revealTreeView();

      const browser = await chromium.connectOverCDP(`http://127.0.0.1:${cdpPort}`);
      let page: Page | undefined;
      try {
        const context = browser.contexts()[0];
        assert.ok(context, "CDP browser exposes no context");
        for (const candidate of context.pages()) {
          if ((await candidate.locator(".monaco-workbench").count()) > 0) {
            page = candidate;
            break;
          }
        }
        assert.ok(page, "No workbench page found via CDP");

        const row = page
          .locator(".monaco-list-row")
          .filter({ hasText: "001 · Real UI Fixture" })
          .first();
        try {
          await row.waitFor({ state: "visible", timeout: 45_000 });
        } catch (err) {
          // Diagnostics: what actually rendered in the tree lists?
          const rows = await page.locator(".monaco-list-row").allTextContents();
          console.error(`Tree rows visible at timeout: ${JSON.stringify(rows.slice(0, 40))}`);
          await captureFailureScreenshot(page, "tree-ui-click");
          throw err;
        }

        // Precondition: the fixture is not already open.
        const fixtureUri = vscode.Uri.file(path.join(fixtureRoot, fixtureRelative));
        const before = vscode.window.visibleTextEditors.some(
          (editor) => editor.document.uri.toString() === fixtureUri.toString(),
        );
        assert.strictEqual(
          before,
          false,
          "fixture todo editor is already visible before the click",
        );

        await row.click();

        // Poll the extension-host API until the click-driven open completes.
        const deadline = Date.now() + 30_000;
        let editor: vscode.TextEditor | undefined;
        while (Date.now() < deadline) {
          editor = vscode.window.visibleTextEditors.find(
            (candidate) => candidate.document.uri.toString() === fixtureUri.toString(),
          );
          if (editor) {
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        assert.ok(editor, "clicking the tree row did not open the fixture todo");

        const content = editor?.document.getText() ?? "";
        assert.ok(
          content.includes(fixtureBodyMarker),
          "opened editor does not contain the fixture Markdown body",
        );
        assert.strictEqual(editor?.document.uri.fsPath, path.join(fixtureRoot, fixtureRelative));
      } catch (err) {
        await captureFailureScreenshot(page, "tree-ui-click");
        throw err;
      } finally {
        // Closes the WebSocket transport only; does not quit the VS Code process.
        await browser.close();
      }
    });
  });
}

import * as assert from "node:assert";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import {
  DEFAULT_SECTION_ORDERS,
  SECTION_IDS,
  normalizeSectionOrder,
} from "../todos/sectionOrder";

const importModule = new Function("url", "return import(url)") as (url: string) => Promise<any>;

const canvasModuleUrl = pathToFileURL(
  path.resolve(__dirname, "../../resources/canvas/agendo-work-session/sectionOrder.mjs"),
).href;

suite("section order parity", () => {
  let canvas: any;

  setup(async () => {
    canvas = await importModule(canvasModuleUrl);
  });

  test("the section universe matches", () => {
    assert.deepStrictEqual([...SECTION_IDS], [...canvas.SECTION_IDS]);
  });

  test("the per-status default orders match", () => {
    const canvasDefaults = canvas.DEFAULT_SECTION_ORDERS as Record<string, readonly string[]>;
    for (const [status, order] of Object.entries(canvasDefaults)) {
      assert.deepStrictEqual(
        (DEFAULT_SECTION_ORDERS as Record<string, readonly string[]>)[status],
        [...order],
        `${status} default order matches the canvas module`,
      );
    }
    const statuses = Object.keys(DEFAULT_SECTION_ORDERS);
    assert.deepStrictEqual(statuses.sort(), Object.keys(canvas.DEFAULT_SECTION_ORDERS).sort());
  });

  test("normalization behaves identically for valid, stale, and malformed layouts", async () => {
    const cases: Array<[string, unknown]> = [
      ["pending", undefined],
      ["pending", null],
      ["pending", "not-an-array"],
      ["pending", []],
      ["pending", ["work-log"]],
      ["pending", ["criteria", "criteria", "description"]],
      ["pending", ["nope", "criteria"]],
      ["pending", ["work-log", 42, null]],
      ["in-progress", ["resume", "criteria"]],
      ["ready", ["criteria", "resume", "work-log", "deps", "scanner", "description", "triage"]],
      ["completed", ["resume"]],
      ["cancelled", []],
      ["unknown-status", ["work-log"]],
      ["", ["criteria"]],
      // Inherited property names must not resolve to a default order on either side.
      ["toString", ["work-log"]],
      ["constructor", []],
      ["__proto__", ["criteria"]],
    ];
    for (const [status, order] of cases) {
      assert.deepStrictEqual(
        normalizeSectionOrder(status, order),
        canvas.normalizeSectionOrder(status, order),
        `normalization matches for status=${JSON.stringify(status)}`,
      );
    }
  });
});
import * as assert from "node:assert/strict";

import { Settings } from "../configuration";
import {
  createSettingsChangeSync,
  type RefreshableView,
  type SettingsChangePhase,
} from "../todos/settingsChangeSync";

/** Event stub: reports which fully-qualified setting keys changed. */
function eventFor(...changed: Settings[]) {
  const keys = new Set(changed.map((key) => `${Settings.Identifier}.${key}`));
  return {
    affectsConfiguration: (candidate: string) => keys.has(candidate),
  };
}

function countingView(): RefreshableView & { refreshCount: number } {
  return { refreshCount: 0, refresh() { this.refreshCount += 1; } };
}

/** Poll until `predicate` holds, instead of sleeping a fixed interval. */
async function waitFor(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error("waitFor timed out");
}

/** Assert `predicate` keeps holding for `ms`, catching a stray extra call. */
async function waitForStable(predicate: () => boolean, ms: number): Promise<void> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (!predicate()) {
      throw new Error("waitForStable: predicate stopped holding");
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

interface Recorded {
  phase: SettingsChangePhase;
  error: unknown;
}

function recorder(): { errors: Recorded[]; onError: (phase: SettingsChangePhase, error: unknown) => void } {
  const errors: Recorded[] = [];
  return {
    errors,
    onError: (phase, error) => {
      errors.push({ phase, error });
    },
  };
}

suite("settings change sync", () => {
  test("ignores a setting outside the extension's buckets", async () => {
    const view = countingView();
    let rescans = 0;
    let projections = 0;
    const log = recorder();
    const sync = createSettingsChangeSync({
      views: [view],
      rescan: async () => {
        rescans += 1;
      },
      syncProjections: async () => {
        projections += 1;
      },
      onError: log.onError,
    });

    await sync.listener(eventFor(Settings.SkillUpdateCheck));

    assert.strictEqual(view.refreshCount, 0);
    assert.strictEqual(rescans, 0);
    assert.strictEqual(projections, 0);
    assert.deepStrictEqual(log.errors, []);
    sync.dispose();
  });

  test("a data setting change syncs projections and schedules a rescan", async () => {
    const view = countingView();
    let rescans = 0;
    let projections = 0;
    const sync = createSettingsChangeSync({
      views: [view],
      rescan: async () => {
        rescans += 1;
      },
      syncProjections: async () => {
        projections += 1;
      },
      debounceMs: 20,
    });

    await sync.listener(eventFor(Settings.GitignoreTodos));
    assert.strictEqual(projections, 1, "projection sync runs for a data setting");
    assert.strictEqual(rescans, 0, "the rescan is debounced");

    await waitFor(() => rescans === 1);
    assert.strictEqual(view.refreshCount, 1, "views refresh after the scan");
    sync.dispose();
  });

  test("a presentation setting change refreshes views without touching disk", async () => {
    const view = countingView();
    let rescans = 0;
    let projections = 0;
    const sync = createSettingsChangeSync({
      views: [view],
      rescan: async () => {
        rescans += 1;
      },
      syncProjections: async () => {
        projections += 1;
      },
    });

    await sync.listener(eventFor(Settings.GroupBy));

    assert.strictEqual(view.refreshCount, 1, "immediate refresh, no debounce wait");
    assert.strictEqual(rescans, 0);
    assert.strictEqual(projections, 0);
    sync.dispose();
  });

  test("rapid data changes coalesce into a single rescan", async () => {
    let rescans = 0;
    const sync = createSettingsChangeSync({
      views: [],
      rescan: async () => {
        rescans += 1;
      },
      syncProjections: async () => undefined,
      debounceMs: 20,
    });

    await sync.listener(eventFor(Settings.GitignoreTodos));
    await sync.listener(eventFor(Settings.GitignoreTodos));
    await sync.listener(eventFor(Settings.GitignoreTodos));
    await waitFor(() => rescans === 1);
    await waitForStable(() => rescans === 1, 80);

    assert.strictEqual(rescans, 1);
    sync.dispose();
  });

  test("a projection failure is reported and later changes still work", async () => {
    const view = countingView();
    const log = recorder();
    let rescans = 0;
    const sync = createSettingsChangeSync({
      views: [view],
      rescan: async () => {
        rescans += 1;
      },
      syncProjections: async () => {
        throw new Error("projection failed");
      },
      onError: log.onError,
      debounceMs: 20,
    });

    await sync.listener(eventFor(Settings.GitignoreTodos));
    await waitFor(() => rescans === 1);
    assert.strictEqual(log.errors.length, 1);
    assert.strictEqual(log.errors[0].phase, "projections");
    assert.strictEqual(view.refreshCount, 1, "views still refresh after the failed projection sync");

    // A later change is unaffected by the earlier failure.
    await sync.listener(eventFor(Settings.ViewMode));
    assert.strictEqual(view.refreshCount, 2);
    sync.dispose();
  });

  test("a scan failure is reported and the listener does not reject", async () => {
    const view = countingView();
    const log = recorder();
    let attempts = 0;
    const sync = createSettingsChangeSync({
      views: [view],
      rescan: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("scan failed");
        }
      },
      syncProjections: async () => undefined,
      onError: log.onError,
      debounceMs: 20,
    });

    await sync.listener(eventFor(Settings.GitignoreTodos));
    await waitFor(() => log.errors.length === 1);
    assert.strictEqual(log.errors[0].phase, "rescan");
    assert.strictEqual(view.refreshCount, 0, "failed scan does not refresh views");

    await sync.listener(eventFor(Settings.GitignoreTodos));
    await waitFor(() => attempts === 2);
    await waitFor(() => view.refreshCount === 1);
    sync.dispose();
  });

  test("root change re-points the registry before the rescan", async () => {
    const order: string[] = [];
    const sync = createSettingsChangeSync({
      views: [],
      rescan: async () => {
        order.push("rescan");
      },
      syncProjections: async () => {
        order.push("projections");
      },
      onRootChanged: async () => {
        order.push("root");
      },
      debounceMs: 20,
    });

    await sync.listener(eventFor(Settings.Root));
    assert.deepStrictEqual(order, ["root", "projections"], "root is re-pointed first");
    await waitFor(() => order.includes("rescan"));
    assert.deepStrictEqual(order, ["root", "projections", "rescan"]);
    sync.dispose();
  });

  test("a root failure is reported and the scan still runs", async () => {
    const log = recorder();
    let rescans = 0;
    const sync = createSettingsChangeSync({
      views: [],
      rescan: async () => {
        rescans += 1;
      },
      syncProjections: async () => undefined,
      onRootChanged: async () => {
        throw new Error("root sync failed");
      },
      onError: log.onError,
      debounceMs: 20,
    });

    await sync.listener(eventFor(Settings.Root));
    await waitFor(() => rescans === 1);
    assert.strictEqual(log.errors.length, 1);
    assert.strictEqual(log.errors[0].phase, "root");
    sync.dispose();
  });

  test("mixed data and presentation changes refresh once immediately and once after the scan", async () => {
    const view = countingView();
    let rescans = 0;
    const sync = createSettingsChangeSync({
      views: [view],
      rescan: async () => {
        rescans += 1;
      },
      syncProjections: async () => undefined,
      debounceMs: 20,
    });

    await sync.listener(eventFor(Settings.GroupBy, Settings.GitignoreTodos));
    assert.strictEqual(view.refreshCount, 1);
    await waitFor(() => rescans === 1);
    assert.strictEqual(view.refreshCount, 2);
    sync.dispose();
  });

  test("dispose cancels a pending debounced rescan", async () => {
    let rescans = 0;
    const sync = createSettingsChangeSync({
      views: [],
      rescan: async () => {
        rescans += 1;
      },
      syncProjections: async () => undefined,
      debounceMs: 20,
    });

    await sync.listener(eventFor(Settings.GitignoreTodos));
    sync.dispose();
    // No scan must ever fire after dispose; poll a bounded window for one.
    let fired = false;
    try {
      await waitFor(() => {
        fired = rescans > 0;
        return fired;
      }, 100);
    } catch {
      // Expected: the predicate never held.
    }

    assert.strictEqual(fired, false);
    assert.strictEqual(rescans, 0);
  });
});
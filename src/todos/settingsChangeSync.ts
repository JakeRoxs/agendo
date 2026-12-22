import { Settings } from "../configuration";

/**
 * Applies user-facing VS Code Settings changes to the extension's own views.
 *
 * VS Code Settings are the source of truth; the extension reads them live on
 * every render. What was missing was *notification*: a settings change fired no
 * event that the native TreeView or board webview listens to, so a changed
 * presentation setting (grouping, sorting, dependency nodes, view mode) stayed
 * invisible until the user ran the manual Refresh command. The canvas dashboard
 * did not have this problem because its loopback server is polled by the browser.
 *
 * This module owns the reaction so it can be exercised without activating the
 * extension host. It never writes settings itself, so it cannot feed back into
 * the configuration-change event it reacts to.
 *
 * Settings are split into two buckets:
 *
 * - **Presentation** settings change how the extension renders what it already
 *   knows. They are applied with an immediate view refresh and nothing else.
 * - **Data** settings change which files are scanned or how they are projected
 *   to disk. They trigger a projection sync plus one debounced rescan, and the
 *   views are refreshed again afterwards because the todo set itself changed.
 *
 * Anything in neither bucket is ignored entirely, so unrelated settings do not
 * cause a four-view refresh and a filesystem watcher restart.
 */

/** Settings that change rendering only; no disk or scan work is needed. */
export const PRESENTATION_SETTINGS: readonly Settings[] = [
  Settings.GroupBy,
  Settings.SortByDate,
  Settings.ShowDependencyNodes,
  Settings.CodeScanningSortByDate,
  Settings.ViewMode,
  Settings.ShowAskAgent,
  Settings.CanvasSectionOrder,
  Settings.CriteriaChangesEnabled,
];

/** Settings that change the scanned file set or the on-disk projection. */
export const DATA_SETTINGS: readonly Settings[] = [
  Settings.Root,
  Settings.CompletedFolder,
  Settings.CancelledFolder,
  Settings.BackloggedFolder,
  Settings.GitignoreTodos,
  Settings.SessionsEnabled,
];

export type SettingsChangePhase = "projections" | "rescan" | "root";

export interface ConfigurationChangeEventLike {
  /** True when the event touches the given fully-qualified setting key. */
  affectsConfiguration(section: string): boolean;
}

/** Anything that re-reads live settings and re-renders. */
export interface RefreshableView {
  refresh(): void;
}

export interface SettingsChangeSyncOptions {
  /** Views that render from live VS Code settings (trees and board webviews). */
  views: RefreshableView[];
  /** Rescan the todo cache from disk; folder and root settings change data. */
  rescan: () => Promise<void>;
  /** Rewrite `.agendo-config.json` and the gitignore projection. */
  syncProjections: () => Promise<void>;
  /** Re-point the root registry at the newly configured root. Optional; only
   *  invoked when `agendo.root` changed. */
  onRootChanged?: () => Promise<void> | void;
  /** Reports a failed phase so the caller can log it. The listener never
   *  rejects; a failure in one phase must not block later settings changes. */
  onError?: (phase: SettingsChangePhase, error: unknown) => void;
  /** Coalescing window for rapid data-setting changes. Defaults to 150 ms. */
  debounceMs?: number;
}

export interface SettingsChangeSync {
  /** Listener for `workspace.onDidChangeConfiguration`. Never rejects. */
  listener(event: ConfigurationChangeEventLike): Promise<void>;
  /** Cancel a pending debounced rescan; call on deactivation. */
  dispose(): void;
}

/** True when the event touches any setting in the given bucket. */
function changedKeys(bucket: readonly Settings[], event: ConfigurationChangeEventLike): Settings[] {
  return bucket.filter((key) => event.affectsConfiguration(`${Settings.Identifier}.${key}`));
}

/**
 * Build the configuration-change reaction. A presentation change is applied
 * with one immediate view refresh. A data change additionally syncs the on-disk
 * projection and schedules a single coalesced rescan; the views are refreshed
 * again afterwards because the scan can change the todo set.
 *
 * The post-rescan refresh is not redundant with the board webviews' own
 * `repository.onDidChange` subscription: the multi-root TreeView is driven by
 * per-root context repositories, which the shared repository's change event
 * does not reach.
 */
export function createSettingsChangeSync(options: SettingsChangeSyncOptions): SettingsChangeSync {
  const debounceMs = options.debounceMs ?? 150;
  const report = (phase: SettingsChangePhase, error: unknown) => {
    options.onError?.(phase, error);
  };
  let timer: NodeJS.Timeout | undefined;

  const refreshViews = () => {
    for (const view of options.views) {
      view.refresh();
    }
  };

  return {
    async listener(event) {
      const presentationChanged = changedKeys(PRESENTATION_SETTINGS, event);
      const dataChanged = changedKeys(DATA_SETTINGS, event);
      if (presentationChanged.length === 0 && dataChanged.length === 0) {
        return;
      }

      // The root must be re-pointed before the scan so the rescan reads the
      // newly configured root rather than the previous one.
      if (dataChanged.includes(Settings.Root)) {
        try {
          await options.onRootChanged?.();
        } catch (error) {
          report("root", error);
        }
      }

      if (dataChanged.length > 0) {
        try {
          await options.syncProjections();
        } catch (error) {
          report("projections", error);
        }
        if (timer) {
          clearTimeout(timer);
        }
        timer = setTimeout(() => {
          timer = undefined;
          void options
            .rescan()
            .then(() => {
              refreshViews();
            })
            .catch((error) => {
              report("rescan", error);
            });
        }, debounceMs);
      }

      if (presentationChanged.length > 0) {
        refreshViews();
      }
    },
    dispose() {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
    },
  };
}
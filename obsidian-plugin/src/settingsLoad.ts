// Pure persisted-data → settings resolution, split out of main.ts so it is
// unit-testable without an Obsidian app.

import { DEFAULT_SETTINGS, type PluginSettings } from "./types";

/** Merge the `settings` object of data.json over defaults. */
export function resolveSettings(raw: { settings?: Partial<PluginSettings> } | null): PluginSettings {
  const stored = raw?.settings ?? {};
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    context: { ...DEFAULT_SETTINGS.context, ...(stored.context ?? {}) },
  };
}

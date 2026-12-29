// Shared by the chat and settings pickers. Model IDs are scoped to a provider.

/** Keep the first label for an ID. Distinguish different snapshots with the same display name. */
export function distinctModels<T extends { id: string; label: string }>(models: T[]): T[] {
  const seen = new Map<string, T>();
  const labels = new Set<string>();
  for (const model of models) {
    const id = model.id.trim();
    if (!id || seen.has(id)) continue;
    let label = model.label.trim() || id;
    if (labels.has(label.toLowerCase())) {
      const withId = `${label} · ${id}`;
      label = withId;
      for (let suffix = 2; labels.has(label.toLowerCase()); suffix++) {
        label = `${withId} (${suffix})`;
      }
    }
    labels.add(label.toLowerCase());
    seen.set(id, { ...model, id, label });
  }
  return [...seen.values()];
}

/**
 * The models a local backend can offer: what the server reported, plus the
 * configured one. A configured model the server didn't report leads the list so
 * it stays selectable — that covers a server that is down and one whose model
 * list has changed since the id was saved.
 */
export function mergeDetectedModels(detected: unknown[], configured = ""): string[] {
  const seen = new Set<string>();
  for (const raw of detected) {
    if (typeof raw === "string" && raw.trim()) seen.add(raw.trim());
  }
  const current = configured.trim();
  return current && !seen.has(current) ? [current, ...seen] : [...seen];
}

import { App, FakeElement } from "obsidian";
import { expect, it } from "vitest";
import type { HostSession } from "../../src/memory/sessions";
import { emptyDigest } from "../../src/memory/transcript";
import { SessionPicker } from "../../src/view/SessionPicker";

it("shows why a session cannot be read", () => {
  const session: HostSession = { id: "a", mtimeMs: 1, preview: "Codex session from 2026-12-01", host: "Codex", unreadable: "It is compressed.", digest: async () => emptyDigest("Codex") };
  const row = new FakeElement("div");
  new SessionPicker(new App(), [session], () => {}).renderSuggestion({ item: session, match: { score: 0, matches: [] } }, row as unknown as HTMLElement);
  expect(row.querySelectorAll("div").map((element) => element.textContent)).toContain("Codex · It is compressed.");
});

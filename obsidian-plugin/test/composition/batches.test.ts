import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requestUrlMock } = vi.hoisted(() => ({ requestUrlMock: vi.fn() }));
vi.mock("obsidian", async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), requestUrl: requestUrlMock }));

import { App, clearNotices, getLastOpenedModal, getNoticeMessages, TFolder, type FakeElement } from "obsidian";
import type ClaudeCompanionPlugin from "../../src/main";
import { DEFAULT_SETTINGS, type PluginSettings } from "../../src/types";
import { errored, MessageBatchesServer, succeeded, type SubmittedRequest } from "../fakes/messageBatches";
import { buildPlugin } from "../fakes/plugin";
import { inboxView } from "../fakes/view";

const KEY = "sk-ant-api-secret";
const BATCH = "utility-batch:msgbatch_1";
const OPTIONS = { rename: false, frontmatter: true, links: false, lint: false, autoApply: true };
const plugins: ClaudeCompanionPlugin[] = [];

function rig(settings: Partial<PluginSettings> = {}, app = new App()) {
  let saved = "";
  Object.assign(app, { loadLocalStorage: () => null, saveLocalStorage: () => undefined });
  const plugin = buildPlugin({
    settings: { ...structuredClone(DEFAULT_SETTINGS), apiKey: KEY, model: "chat-model", utilityModel: "small-model", utilityBatchRuns: true, sourceInboxFolder: "Clippings", ...settings },
    saveData: async (data: unknown) => { saved = JSON.stringify(data); },
  }, app);
  plugins.push(plugin);
  const record = () => plugin.activity.snapshot().records.find(({ id }) => id === BATCH);
  return { app, plugin, record, saved: () => saved };
}

let server: MessageBatchesServer;
beforeEach(() => {
  server = new MessageBatchesServer();
  requestUrlMock.mockReset().mockImplementation(server.handle);
  clearNotices();
});
afterEach(() => { for (const plugin of plugins.splice(0)) plugin.batchRuns().dispose(); });

const about = (request: SubmittedRequest, text: string): boolean => JSON.stringify(request.params.messages).includes(text);
const extracted = (title: string): string => JSON.stringify({ title, site: "Example", summary: `About ${title}.` });
const tagged = "TITLE: T\nTAGS: gardening\nSUMMARY: A garden note.";
const posts = (): number => server.calls.filter(({ method }) => method === "POST").length;

function clippings(app: App) {
  return ["First", "Second", "Third"].map((name) => app.vault.seed(`Clippings/${name}.md`, `${name} clip body.`));
}

async function enrichAll(plugin: ClaudeCompanionPlugin): Promise<FakeElement> {
  const view = inboxView(plugin);
  await view.render();
  const root = view.contentEl as unknown as FakeElement;
  root.querySelector(".cc-inbox-enrich-all")!.dispatchEvent({ type: "click" });
  await vi.waitFor(() => expect(root.querySelector(".cc-inbox-operation-status")?.textContent).toContain("waiting for batch results"));
  return root;
}

describe("whole-inbox enrichment in a batch", () => {
  it("submits every clip once, leaves them untouched while waiting, and enriches each from its own result", async () => {
    const { app, plugin, record } = rig();
    const files = clippings(app);
    const root = await enrichAll(plugin);
    expect(posts()).toBe(1);
    expect(server.batches.get("msgbatch_1")!.map(({ params }) => params.model)).toEqual(["small-model", "small-model", "small-model"]);
    expect(root.querySelectorAll(".cc-inbox-enrichment-status").map((el) => el.textContent)).toEqual(Array(3).fill("Waiting for batch results"));
    for (const file of files) expect(await app.vault.read(file)).not.toContain("source_enriched");

    server.finish("msgbatch_1", (request) => about(request, "Second clip body")
      ? errored("Bad request")
      : succeeded(extracted(about(request, "First clip body") ? "First title" : "Third title")));
    await plugin.shell().companionChrome().runActivityRecovery!(BATCH, "check-batch");

    expect(await app.vault.read(files[0]!)).toMatch(/source_enriched: true/);
    expect(await app.vault.read(files[0]!)).toContain("First title");
    expect(await app.vault.read(files[1]!)).toBe("Second clip body.");
    expect(await app.vault.read(files[2]!)).toContain("Third title");
    expect(record()).toMatchObject({ state: "needs-attention", succeeded: 2, failed: 1 });
    expect(posts()).toBe(1);
  });

  it("collects after a reload from data.json, which holds neither the key nor the clip text", async () => {
    const first = rig();
    const files = clippings(first.app);
    await enrichAll(first.plugin);
    first.plugin.batchRuns().dispose();
    const data = JSON.parse(first.saved()) as { utilityBatches: unknown };
    expect(JSON.stringify(data.utilityBatches)).toContain("Clippings/First.md");
    expect(JSON.stringify(data.utilityBatches)).not.toContain(KEY);
    expect(first.saved()).not.toContain("clip body");

    server.finish("msgbatch_1", () => succeeded(extracted("Garden notes")));
    const second = rig({}, first.app);
    second.plugin.batchRuns().restore(data.utilityBatches);
    await second.plugin.batchRuns().resume();
    for (const file of files) expect(await first.app.vault.read(file)).toMatch(/source_enriched: true/);
    expect(second.record()?.state).toBe("succeeded");
    expect(server.batches.size).toBe(0);
    expect((JSON.parse(second.saved()) as { utilityBatches: unknown }).utilityBatches).toEqual([]);
  });
});

describe("folder tagging in a batch", () => {
  const folder = (children: unknown[]): TFolder => Object.assign(new TFolder(), { path: "Notes", children }) as TFolder;

  async function tidyFolder(plugin: ClaudeCompanionPlugin, target: TFolder, options: typeof OPTIONS): Promise<void> {
    const running = plugin.noteFlows().enrichFolderFlow(target);
    const picker = getLastOpenedModal()!.contentEl as unknown as FakeElement;
    const wanted = [options.rename, options.frontmatter, options.links, options.lint, options.autoApply];
    picker.querySelectorAll('[role="switch"]').forEach((el, index) => {
      if ((el.getAttribute("aria-checked") === "true") !== wanted[index]) el.querySelector("input")!.dispatchEvent({ type: "change" });
    });
    picker.querySelectorAll("button").find((button) => button.textContent === "Tidy")!.dispatchEvent({ type: "click" });
    await running;
  }

  it("writes tags and a summary from the results when changes apply without a review", async () => {
    const { app, plugin, record } = rig();
    const notes = ["a", "b"].map((name) => app.vault.seed(`Notes/${name}.md`, `Garden ${name}.`));
    await tidyFolder(plugin, folder(notes), OPTIONS);
    expect(getNoticeMessages()).toContain("2 notes are waiting for batch results. Progress is in Activity.");
    server.finish("msgbatch_1", () => succeeded(tagged));
    await plugin.batchRuns().check();
    for (const note of notes) {
      expect(await app.vault.read(note)).toContain("gardening");
      expect(await app.vault.read(note)).toContain("A garden note.");
    }
    expect(record()?.state).toBe("succeeded");
    expect(posts()).toBe(1);
  });

  it("keeps the results for a review when changes need one", async () => {
    const { app, plugin, record } = rig();
    const notes = ["a", "b"].map((name) => app.vault.seed(`Notes/${name}.md`, `Garden ${name}.`));
    await tidyFolder(plugin, folder(notes), { ...OPTIONS, autoApply: false });
    server.finish("msgbatch_1", () => succeeded(tagged));
    await plugin.batchRuns().check();
    expect(await app.vault.read(notes[0]!)).toBe("Garden a.");
    expect(record()?.recovery.map(({ label }) => label)).toEqual(["Review results", "Discard batch"]);
  });
});

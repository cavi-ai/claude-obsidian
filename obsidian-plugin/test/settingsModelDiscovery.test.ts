import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SettingGroupItem } from "obsidian";
import { ButtonComponent, FakeElement, Setting } from "./fakes/obsidian";
import { catalogOver } from "./fakes/modelsApi";
import { catalogsListing, catalogsOver, reportedCatalogs } from "./fakes/modelCatalogs";
import { OllamaProvider } from "../src/providers/ollama";
import { OpenAICompatProvider } from "../src/providers/openaiCompat";
import { ProviderRouter } from "../src/providers/router";
import { claudeModelItem } from "../src/settingsItems/cliModels";
import type { ConnectionItemsContext } from "../src/settingsItems/connection";
import { localModelsItems } from "../src/settingsItems/localModels";
import { semanticItems, type SemanticItemsContext } from "../src/settingsItems/semantic";
import { buildModelCatalogs } from "../src/composition/models";
import { DEFAULT_SETTINGS } from "../src/types";

const { requestUrlMock } = vi.hoisted(() => ({ requestUrlMock: vi.fn() }));
vi.mock("obsidian", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()), requestUrl: requestUrlMock,
}));

beforeEach(() => requestUrlMock.mockReset());

function settingsHost() {
  const listeners = new Set<() => void>();
  return {
    settings: structuredClone(DEFAULT_SETTINGS),
    async saveSettings() { for (const listener of listeners) listener(); },
    onSettingsChanged(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

function options(row: Setting): (string | null)[] {
  return row.settingEl.querySelectorAll("option").map(option => option.getAttribute("value"));
}

function render(item: SettingGroupItem | undefined): Setting {
  if (!item || !("render" in item) || !item.render) throw new Error("Expected a rendered settings row");
  const row = new Setting(new FakeElement());
  item.render(row as never, undefined as never);
  return row;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

function renderOllama(host = settingsHost()) {
  const router = () => ({ ollama: new OllamaProvider(host.settings.ollamaHost, host.settings.ollamaModel) }) as never;
  const catalogs = catalogsOver({ settings: host.settings, router });
  const plugin = { ...host, router, modelCatalogs: () => catalogs, refreshViews: () => {} };
  const detected = { ollama: null, endpoint: null };
  const rows = localModelsItems({ plugin, detected, update: () => {}, renderStatus: () => {} });
  const row = render(rows.find(item => item.name === "Local chat model"));
  const detect = row.components.find(component => component instanceof ButtonComponent) as ButtonComponent;
  return { plugin, row, detect };
}

const tags = (...names: string[]) => ({ status: 200, json: { models: names.map(name => ({ name })) } });
const completion = { status: 200, json: { capabilities: ["completion"] } };
const embedding = { status: 200, json: { capabilities: ["embedding"] } };

describe("settings model discovery", () => {
  it.each(["openaiCompatHost", "openaiCompatKey"] as const)("ignores endpoint results after changing %s", async key => {
    const host = settingsHost();
    host.settings.openaiCompatHost = "https://first.test";
    const reply = deferred<string[]>();
    const started = deferred<void>();
    const plugin = { ...host, router: () => ({ openaiCompat: { listModels: () => {
      started.resolve();
      return reply.promise;
    } } }) as never, modelCatalogs: reportedCatalogs, refreshViews: vi.fn() };
    const detected = { ollama: null, endpoint: null };
    const rows = localModelsItems({ plugin, detected, update: vi.fn(), renderStatus: vi.fn() });
    const row = render(rows.find(item => item.name === "Endpoint model"));
    const detect = row.components.find(component => component instanceof ButtonComponent) as ButtonComponent;
    detect.simulateClick();
    await started.promise;
    host.settings[key] = key === "openaiCompatHost" ? "https://second.test" : "changed";
    await host.saveSettings();
    reply.resolve(["first-model"]);
    await new Promise<void>(resolve => setImmediate(resolve));
    expect(host.settings.openaiCompatModel).toBe("");
    expect(detected.endpoint).toBeNull();
    expect(detect.buttonEl.textContent).toBe("Detect");
  });

  it("lists what the endpoint reports and saves only the model the user picks", async () => {
    const host = settingsHost();
    host.settings.openaiCompatHost = "http://endpoint.test";
    requestUrlMock.mockResolvedValue({ status: 200, json: { data: [{ id: "served-a" }, { id: "served-b" }] } });
    const updated = deferred<void>();
    const plugin = { ...host, router: () => ({ openaiCompat: new OpenAICompatProvider(host.settings.openaiCompatHost, host.settings.openaiCompatModel, "") }) as never, modelCatalogs: reportedCatalogs, refreshViews: () => {} };
    const detected = { ollama: null, endpoint: null };
    const row = () => render(localModelsItems({ plugin, detected, update: () => updated.resolve(), renderStatus: () => {} }).find(item => item.name === "Endpoint model"));
    (row().components.find(component => component instanceof ButtonComponent) as ButtonComponent).simulateClick();
    await updated.promise;
    expect(host.settings.openaiCompatModel).toBe("");

    const listed = row();
    const select = listed.settingEl.querySelector("select")!;
    expect(options(listed)).toEqual(["", "served-a", "served-b"]);
    expect(select.value).toBe("");
    select.value = "served-b";
    select.dispatchEvent({ type: "change" });
    await vi.waitFor(() => expect(host.settings.openaiCompatModel).toBe("served-b"));
    expect(options(row())).toEqual(["served-a", "served-b"]);
  });

  it("ignores a delayed Ollama detection after the host changes", async () => {
    const { plugin, row, detect } = renderOllama();
    const started = deferred<void>();
    const reply = deferred<ReturnType<typeof tags>>();
    requestUrlMock.mockImplementationOnce(() => { started.resolve(); return reply.promise; });
    requestUrlMock.mockResolvedValue(completion);

    detect.simulateClick();
    await started.promise;
    plugin.settings.ollamaHost = "http://ollama-b.test";
    await plugin.saveSettings();
    reply.resolve(tags("previous-host:latest"));
    await new Promise<void>(resolve => setImmediate(resolve));

    expect(plugin.settings.ollamaModel).toBe(DEFAULT_SETTINGS.ollamaModel);
    expect(options(row)).not.toContain("previous-host:latest");
    expect(detect.buttonEl.textContent).toBe("Detect");
  });

  it("offers the server's chat models without picking one, and clears them on a host change", async () => {
    const { plugin, row, detect } = renderOllama();
    requestUrlMock.mockResolvedValueOnce(tags("nomic-embed-text:latest", "qwen2.5:latest"))
      .mockResolvedValueOnce(embedding).mockResolvedValueOnce(completion);

    detect.simulateClick();
    await vi.waitFor(() => expect(options(row)).toEqual(["", "qwen2.5:latest"]));
    expect(plugin.settings.ollamaModel).toBe("");
    const select = row.settingEl.querySelector("select")!;
    select.value = "qwen2.5:latest";
    select.dispatchEvent({ type: "change" });
    expect(plugin.settings.ollamaModel).toBe("qwen2.5:latest");
    plugin.settings.ollamaHost = "http://ollama-b.test";
    await plugin.saveSettings();

    expect(options(row)).not.toContain("nomic-embed-text:latest");
    expect(row.settingEl.querySelector("select")).toBeNull();
    expect(row.settingEl.querySelector("input")?.value).toBe("qwen2.5:latest");
  });

  it("offers the Ollama server's models as embedding models and keeps the saved one", async () => {
    const host = settingsHost();
    Object.assign(host.settings, { embeddingEngine: "ollama", semanticEnabled: true });
    requestUrlMock.mockResolvedValue(tags("embed-a:latest", "embed-b:latest"));
    const catalogs = buildModelCatalogs({
      app: { loadLocalStorage: () => null, saveLocalStorage: () => undefined }, settings: host.settings,
      router: () => ({ ollama: new OllamaProvider(host.settings.ollamaHost, "") }),
    } as never);
    const embeddingRow = () => render(semanticItems({ plugin: { ...host, modelCatalogs: () => catalogs } } as unknown as SemanticItemsContext).find(item => item.name === "Ollama embedding model"));
    const row = embeddingRow();
    await vi.waitFor(() => expect(options(row)).toEqual(["", "embed-a:latest", "embed-b:latest"]));
    expect(host.settings.embeddingModel).toBe("");
    host.settings.embeddingModel = "saved-embed";
    const saved = embeddingRow();
    await vi.waitFor(() => expect(options(saved)).toEqual(["saved-embed", "embed-a:latest", "embed-b:latest"]));
  });

  it("keeps the saved Claude ID and updates the mounted picker when the gateway changes", async () => {
    const host = settingsHost();
    host.settings.baseUrl = "https://gateway-a.test";
    host.settings.model = "claude-saved";
    const registry = catalogOver(() => host.settings.baseUrl, async () => {
      if (host.settings.baseUrl === "https://gateway-b.test") throw new Error("offline");
      return { data: [
        { type: "model", id: "claude-saved", display_name: "Saved model" },
        { type: "model", id: "claude-gateway-a", display_name: "Gateway A model" },
      ] };
    });
    await registry.refresh();
    const plugin = { ...host, modelCatalogs: () => ({ claude: registry, "claude-cli": registry }) };
    const row = render(claudeModelItem({ plugin } as unknown as ConnectionItemsContext));
    expect(options(row)).toContain("claude-gateway-a");

    host.settings.baseUrl = "https://gateway-b.test";
    await host.saveSettings();
    await registry.refresh();

    expect(options(row)).not.toContain("claude-gateway-a");
    expect(options(row)).toContain("claude-saved");
    expect(row.settingEl.querySelector("select")?.value).toBe("claude-saved");
  });

  it("offers the API's utility models when Claude Code answers chat", async () => {
    const host = settingsHost();
    Object.assign(host.settings, { chatBackend: "claude-cli", apiKey: "sk-ant-test", utilityModel: "saved-utility" });
    const router = new ProviderRouter(host.settings);
    requestUrlMock.mockResolvedValue({ status: 200, json: { data: [{ type: "model", id: "listed-model", display_name: "Listed model" }] } });
    const catalogs = buildModelCatalogs({
      app: { loadLocalStorage: () => null, saveLocalStorage: () => undefined }, settings: host.settings, router: () => router,
    } as never);
    const plugin = { ...host, router: () => router, modelCatalogs: () => catalogs, refreshViews: () => {} };
    const row = render(localModelsItems({ plugin, detected: { ollama: null, endpoint: null }, update: () => {}, renderStatus: () => {} }).find(item => item.name === "Claude utility model"));
    const select = row.settingEl.querySelector("select")!;
    await vi.waitFor(() => expect(options(row)).toEqual(["", "listed-model", "saved-utility"]));
    expect(requestUrlMock).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining("/v1/models") }));
    expect(catalogs.claude.models()).toEqual([]);
    expect(select.value).toBe("saved-utility");
    select.value = "listed-model";
    select.dispatchEvent({ type: "change" });
    expect(host.settings.utilityModel).toBe("listed-model");
    select.value = "";
    select.dispatchEvent({ type: "change" });
    expect(host.settings.utilityModel).toBe("");
  });

  it("saves a Claude Code model separately from the API model in the connection settings", async () => {
    const host = settingsHost();
    Object.assign(host.settings, { chatBackend: "claude-cli", model: "api-model" });
    const catalogs = await catalogsListing({ "claude-cli": [{ id: "opus[1m]", label: "Opus (1M context)" }] });
    const plugin = { ...host, modelCatalogs: () => catalogs };
    const row = render(claudeModelItem({ plugin } as unknown as ConnectionItemsContext));
    const select = row.settingEl.querySelector("select")!;
    expect(options(row)).toEqual(["", "opus[1m]"]);
    select.value = "opus[1m]";
    select.dispatchEvent({ type: "change" });
    expect(host.settings).toMatchObject({ model: "api-model", claudeCodeModel: "opus[1m]" });

    host.settings.chatBackend = "claude";
    await host.saveSettings();
    expect(select.value).toBe("api-model");
    expect(options(row)).not.toContain("opus[1m]");
  });
});

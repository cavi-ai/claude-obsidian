import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestUrlMock } = vi.hoisted(() => ({ requestUrlMock: vi.fn() }));
vi.mock("obsidian", async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), requestUrl: requestUrlMock }));

import { AnthropicProvider } from "../src/providers/anthropic";
import { buildClaudeModels } from "../src/composition/models";
import { CLAUDE_MODELS } from "../src/claude/models";
import { modelLabel } from "../src/claude/models";
import { DEFAULT_SETTINGS } from "../src/types";
import { ProviderRouter } from "../src/providers/router";
import { UNREPORTED } from "../src/models/catalog";
import { MODELS_API_RESPONSE } from "./fakes/modelsApi";
import { ModelCatalogSource } from "../src/view/chat/modelCatalog";
import { mobileModelChoices } from "../src/view/mobileModelChoices";
import type { ComposerHost } from "../src/view/chat/hosts";

const apiResponse = {
  data: [
    { type: "model", id: "claude-sonnet-5-5", display_name: "Sonnet 5.5 (api name)", created_at: "2026-06-01T00:00:00Z" },
    { type: "model", id: "claude-brand-new-7", display_name: "Claude Brand New 7", created_at: "2026-11-01T00:00:00Z" },
  ],
  has_more: false,
};

function rig(over: { chatBackend?: "auto" | "claude" | "claude-cli"; apiKey?: string; baseUrl?: string; device?: Map<string, unknown> } = {}) {
  const settings = { ...structuredClone(DEFAULT_SETTINGS), chatBackend: over.chatBackend ?? "claude", apiKey: over.apiKey ?? "sk-ant-api-one", baseUrl: over.baseUrl ?? "" };
  const device = over.device ?? new Map<string, unknown>();
  const app = { loadLocalStorage: (key: string) => device.get(key) ?? null, saveLocalStorage: (key: string, data: unknown) => void device.set(key, data) };
  const state = { provider: null as AnthropicProvider | null };
  const build = (): AnthropicProvider => new AnthropicProvider({ mode: "apiKey", apiKey: settings.apiKey, oauthToken: "", baseUrl: settings.baseUrl, env: {} });
  const host = { app, settings, router: () => ({ anthropic: (state.provider = build()) }) };
  const registry = buildClaudeModels(host as never);
  return { settings, registry, host, device };
}

const values = (source: ModelCatalogSource, backend: string): string[] =>
  source.snapshot().find((g) => g.backend === backend)!.choices.map((c) => c.value);

beforeEach(() => requestUrlMock.mockReset());

describe("Claude models from the Models API", () => {
  it("drops previously advertised models immediately on a credential change even if refresh fails", async () => {
    const { registry, settings } = rig();
    requestUrlMock.mockResolvedValueOnce({ status: 200, json: apiResponse, text: "" });
    await registry.refresh();
    expect(registry.models().length).toBeGreaterThan(CLAUDE_MODELS.length);
    settings.apiKey = "other";
    requestUrlMock.mockRejectedValueOnce(new Error("offline"));
    const changed = registry.refresh();
    expect(registry.models()).toEqual(CLAUDE_MODELS);
    expect(await changed).toBe(true);
    expect(registry.models()).toEqual(CLAUDE_MODELS);
  });

  it("offers an id that exists only in the fetched list, labelled by display name", async () => {
    requestUrlMock.mockResolvedValue({ status: 200, json: apiResponse, text: "" });
    const { settings, registry, host } = rig();
    const source = new ModelCatalogSource(host as unknown as ComposerHost, () => settings.model, false, registry);
    expect(values(source, "claude")).not.toContain("claude:claude-brand-new-7");
    const update = vi.fn();
    await source.refresh(update);
    expect(values(source, "claude")).toContain("claude:claude-brand-new-7");
    const choice = source.snapshot().find((g) => g.backend === "claude")!.choices.find((c) => c.value === "claude:claude-brand-new-7");
    expect(choice?.label).toBe("Claude Brand New 7");
    expect(source.snapshot().find((g) => g.backend === "claude")!.choices.find((c) => c.value === "claude:claude-sonnet-5-5")?.label).toBe("Claude Sonnet 5.5");
    expect(update).toHaveBeenCalled();
    expect(modelLabel("claude-brand-new-7", registry.models())).toBe("Claude Brand New 7");
    expect(mobileModelChoices({ ollamaModels: [], configuredOllamaModel: "", openaiCompatHost: "", openaiCompatModel: "", claudeModels: registry.models() }).map((c) => c.value)).toContain("claude-brand-new-7");
  });

  it("keeps the curated choices when the fetch fails", async () => {
    requestUrlMock.mockResolvedValue({ status: 500, json: {}, text: "boom" });
    const { settings, registry, host } = rig();
    const source = new ModelCatalogSource(host as unknown as ComposerHost, () => settings.model, false, registry);
    await source.refresh(() => {});
    expect(values(source, "claude")).toEqual(CLAUDE_MODELS.map((m) => `claude:${m.id}`));
    requestUrlMock.mockRejectedValue(new Error("offline"));
    await registry.refresh();
    expect(registry.models()).toEqual(CLAUDE_MODELS);
    requestUrlMock.mockResolvedValue({ status: 200, json: { unexpected: true }, text: "" });
    await registry.refresh();
    expect(registry.models()).toEqual(CLAUDE_MODELS);
  });

  it("does not request models without a credential or on the Claude Code backend", async () => {
    const none = rig({ apiKey: "" });
    expect(await none.registry.refresh()).toBe(false);
    const cli = rig({ chatBackend: "claude-cli" });
    expect(await cli.registry.refresh()).toBe(false);
    expect(requestUrlMock).not.toHaveBeenCalled();
    expect(cli.registry.models()).toEqual(CLAUDE_MODELS);
  });

  it("fetches once per credential and again after the credential changes", async () => {
    requestUrlMock.mockResolvedValue({ status: 200, json: apiResponse, text: "" });
    const { settings, registry } = rig();
    expect(await registry.refresh()).toBe(true);
    expect(await registry.refresh()).toBe(false);
    expect(requestUrlMock).toHaveBeenCalledTimes(1);
    settings.apiKey = "sk-ant-api-two";
    expect(await registry.refresh()).toBe(true);
    expect(requestUrlMock).toHaveBeenCalledTimes(2);
    expect(requestUrlMock.mock.calls[1]![0]).toMatchObject({ method: "GET", url: "https://api.anthropic.com/v1/models?limit=1000", headers: expect.objectContaining({ "x-api-key": "sk-ant-api-two" }) });
    settings.apiKey = "";
    await registry.refresh();
    expect(registry.models()).toEqual(CLAUDE_MODELS);
  });

  it("asks again once the list is stale, so a model released mid-session appears", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-20T12:00:00Z"));
      requestUrlMock.mockResolvedValue({ status: 200, json: apiResponse, text: "" });
      const { registry } = rig();
      expect(await registry.refresh()).toBe(true);
      const released = { ...apiResponse, data: [...apiResponse.data, { type: "model", id: "claude-later-8", display_name: "Claude Later 8", created_at: "2026-12-21T00:00:00Z" }] };
      requestUrlMock.mockResolvedValue({ status: 200, json: released, text: "" });
      expect(await registry.refresh()).toBe(false);
      expect(registry.models().map((m) => m.id)).not.toContain("claude-later-8");
      vi.setSystemTime(new Date("2026-12-21T12:00:00Z"));
      expect(await registry.refresh()).toBe(true);
      expect(registry.models().map((m) => m.id)).toContain("claude-later-8");
      expect(await registry.refresh()).toBe(false);
      expect(requestUrlMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([500, 200])("retries a stale refresh immediately after a status %i response with no models", async status => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      requestUrlMock.mockResolvedValue({ status: 200, json: apiResponse, text: "" });
      const { registry } = rig();
      expect(await registry.refresh()).toBe(true);
      const cached = registry.models();
      vi.setSystemTime(Date.now() + 10 * 60_000);
      requestUrlMock.mockResolvedValueOnce({ status, json: { data: [] }, text: "" });
      expect(await registry.refresh()).toBe(false);
      expect(registry.models()).toBe(cached);

      const released = { type: "model", id: "claude-later-8", display_name: "Claude Later 8" };
      requestUrlMock.mockResolvedValue({ status: 200, json: { data: [...apiResponse.data, released] }, text: "" });
      expect(await registry.refresh()).toBe(true);
      expect(registry.models()).toContainEqual({ id: released.id, label: released.display_name });
      expect(requestUrlMock).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports the window and request fields of a fetched model the curated list does not name", async () => {
    requestUrlMock.mockResolvedValue({ status: 200, json: MODELS_API_RESPONSE, text: "" });
    const { registry } = rig();
    expect(CLAUDE_MODELS.map((m) => m.id)).not.toContain("claude-haiku-5-5");
    expect(registry.capabilities("claude-haiku-5-5")).toBe(UNREPORTED);
    expect(await registry.refresh()).toBe(true);
    expect(registry.models().map((m) => m.id)).toContain("claude-haiku-5-5");
    expect(registry.capabilities("claude-haiku-5-5")).toEqual({ temperature: false, thinking: "adaptive", effortLevels: ["low", "medium", "high", "xhigh", "max"], thinkingOff: "disabled" });
    expect(registry.contextWindow("claude-haiku-5-5")).toBe(1_000_000);
    expect(registry.contextWindow("claude-haiku-4-5")).toBe(200_000);
  });

  it("keeps the reported fields on the device for the same endpoint, and the picker list per credential", async () => {
    requestUrlMock.mockResolvedValue({ status: 200, json: MODELS_API_RESPONSE, text: "" });
    const first = rig();
    await first.registry.refresh();
    requestUrlMock.mockReset();
    const restarted = rig({ apiKey: "sk-ant-api-two", device: first.device });
    expect(restarted.registry.capabilities("claude-opus-5-6").thinking).toBe("always");
    expect(restarted.registry.models()).toEqual(CLAUDE_MODELS);
    const gateway = rig({ baseUrl: "https://gateway.test", device: first.device });
    expect(gateway.registry.capabilities("claude-opus-5-6")).toBe(UNREPORTED);
    expect(requestUrlMock).not.toHaveBeenCalled();
  });

  it("a router built on the catalog sends the reported off switch and pings the selected model", async () => {
    requestUrlMock.mockResolvedValue({ status: 200, json: MODELS_API_RESPONSE, text: "" });
    const { registry, settings } = rig();
    await registry.refresh();
    settings.model = "claude-sonnet-5-5";
    const router = new ProviderRouter(settings, undefined, { modelCapabilities: (id) => registry.capabilities(id) });
    requestUrlMock.mockReset();
    requestUrlMock.mockResolvedValue({ status: 200, json: { content: [{ type: "text", text: "ok" }] }, text: "" });
    expect((await router.anthropic.test()).ok).toBe(true);
    await router.anthropic.complete({ system: "", messages: [{ role: "user", content: "hi" }], model: "claude-sonnet-5-5", maxTokens: 64, thinking: { type: "disabled" } });
    const [ping, utility] = requestUrlMock.mock.calls.map(([options]) => JSON.parse((options as { body: string }).body) as Record<string, unknown>);
    expect(ping).toMatchObject({ model: "claude-sonnet-5-5", max_tokens: 1 });
    expect(utility!.thinking).toEqual({ type: "between_tools" });
  });

  it("discovers Claude utility capabilities on a local chat backend only when work is routed to Claude", async () => {
    const { registry, settings } = rig({ chatBackend: "claude-cli" });
    settings.model = "claude-haiku-4-5-20251001";
    settings.utilityBackend = "claude";
    const router = new ProviderRouter(settings, undefined, {
      modelCapabilities: id => registry.capabilities(id),
      refreshModelCatalog: () => registry.refresh(true),
    });
    expect(await registry.refresh()).toBe(false);
    expect(requestUrlMock).not.toHaveBeenCalled();
    requestUrlMock.mockResolvedValueOnce({ status: 200, json: MODELS_API_RESPONSE, text: "" });
    requestUrlMock.mockResolvedValueOnce({ status: 200, json: { content: [{ type: "text", text: "ok" }] }, text: "" });

    const selection = router.resolveUtilityForRuntime({ isMobile: false });
    if (selection.state !== "configured-provider") throw new Error(`Unexpected utility route: ${selection.state}`);
    await expect(router.completeResolved(selection, { system: "", user: "Summarize", thinking: { type: "disabled" } })).resolves.toMatchObject({ text: "ok" });

    expect(requestUrlMock.mock.calls.map(([request]) => request.method)).toEqual(["GET", "POST"]);
    expect(JSON.parse(requestUrlMock.mock.calls[1]![0].body)).toMatchObject({ temperature: 0, thinking: { type: "disabled" } });
  });
});

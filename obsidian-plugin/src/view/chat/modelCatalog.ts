import { CLAUDE_MODELS, modelLabel, resolveModelId } from "../../claude/models";
import { DEVICE_MODELS } from "../../device/models";
import { distinctModels, mergeDetectedModels, ollamaKey } from "../../providers/localModels";
import { chatBackendForRuntime } from "../../providers/runtimeBackend";
import type { CliBackendId } from "../../providers/router";
import type { CliModel } from "../../cli/modelDiscovery";
import type { ClaudeModel, PluginSettings } from "../../types";
import type { ClaudeModelRegistry } from "../../claude/modelRegistry";
import { cliModelChoices } from "../cliModelChoices";
import type { ComposerHost } from "./hosts";
import { cliEntries } from "./cliEntries";

export interface ModelChoice { value: string; label: string }
export interface ModelChoiceGroup { backend: PluginSettings["chatBackend"] | "claude-routes"; label: string; choices: ModelChoice[] }
export interface ModelDiscovery { ollama?: string[]; endpoint?: string[]; codex?: CliModel[]; opencode?: CliModel[]; agy?: CliModel[] }

export const MODEL_BACKEND_LABELS: Record<PluginSettings["chatBackend"], string> = {
  auto: "Auto", claude: "Claude API", "claude-cli": "Claude Code", "codex-cli": "Codex", "opencode-cli": "OpenCode", "agy-cli": "Antigravity",
  local: "Ollama", custom: "Endpoint", device: "On-device GPU",
};

export function selectedModelValue(settings: PluginSettings, claudeModel: string, isMobile: boolean): string {
  const backend = chatBackendForRuntime(settings.chatBackend, isMobile);
  switch (backend) {
    case "codex-cli": return `codex-cli:${settings.codexModel.trim()}`;
    case "opencode-cli": return `opencode-cli:${settings.opencodeModel.trim()}`;
    case "agy-cli": return `agy-cli:${settings.agyModel.trim()}`;
    case "device": return `device:${settings.deviceChatModel}`;
    case "local": return `ollama:${settings.ollamaModel.trim()}`;
    case "custom": return `custom:${settings.openaiCompatModel.trim()}`;
    default: return `${backend}:${claudeModel.trim() || resolveModelId(settings.model, settings.customModel)}`;
  }
}

/** One route-explicit catalog for both the header picker and composer select. */
export function modelCatalog(input: {
  settings: PluginSettings; claudeModel: string; isMobile: boolean;
  availableCli?: CliBackendId[]; detected?: ModelDiscovery; claudeModels?: ClaudeModel[];
}, layout: "routes" | "picker" = "routes"): ModelChoiceGroup[] {
  const { settings, isMobile } = input;
  const detected = input.detected ?? {};
  const models = input.claudeModels ?? CLAUDE_MODELS;
  const configured = resolveModelId(settings.model, settings.customModel);
  const claudeModel = input.claudeModel.trim() || configured;
  const claude = distinctModels([...models, ...[configured, claudeModel].map(id => ({ id, label: modelLabel(id, models) }))]);
  const group = (backend: PluginSettings["chatBackend"], choices: ModelChoice[]): ModelChoiceGroup => ({ backend, label: MODEL_BACKEND_LABELS[backend], choices });
  const available = (id: CliBackendId) => !isMobile && (input.availableCli?.includes(id) || settings.chatBackend === id);
  const routes: Array<"auto" | "claude" | "claude-cli"> = ["auto", "claude"];
  if (available("claude-cli")) routes.push("claude-cli");
  const claudeGroup = (backend: typeof routes[number]) => group(backend, claude.map(({ id, label }) => ({ value: `${backend}:${id}`, label })));
  // Both pickers list each Claude model on the active connection once. A
  // connection shortcut keeps the chat's model, including a custom ID.
  const primary = routes.find(id => id === settings.chatBackend) ?? "claude";
  const groups: ModelChoiceGroup[] = layout === "routes" ? routes.map(claudeGroup) : [
    { ...claudeGroup(primary), backend: "claude", label: primary === "auto" ? "Claude · Auto" : MODEL_BACKEND_LABELS[primary] },
    {
      backend: "claude-routes", label: `Use ${modelLabel(claudeModel, claude)} via`,
      choices: routes.filter(id => id !== primary).map(id => ({ value: `${id}:${claudeModel}`, label: MODEL_BACKEND_LABELS[id] })),
    },
  ];
  if (!isMobile) {
    for (const backend of ["codex-cli", "opencode-cli", "agy-cli"] as const) {
      if (!available(backend)) continue;
      const detectedFor = backend === "codex-cli" ? detected.codex ?? [] : backend === "agy-cli" ? detected.agy ?? [] : detected.opencode ?? [];
      const configuredFor = backend === "codex-cli" ? settings.codexModel : backend === "agy-cli" ? settings.agyModel : settings.opencodeModel;
      groups.push(group(backend, cliModelChoices(
        detectedFor,
        configuredFor,
        MODEL_BACKEND_LABELS[backend],
      ).map(model => ({ value: `${backend}:${model.id}`, label: model.label }))));
    }
  }
  const local = mergeDetectedModels(detected.ollama ?? [], settings.ollamaModel, ollamaKey);
  if (local.length) groups.push(group("local", local.map(id => ({ value: `ollama:${id}`, label: id }))));
  if (settings.openaiCompatHost.trim() || settings.chatBackend === "custom") {
    const endpoint = mergeDetectedModels(detected.endpoint ?? [], settings.openaiCompatModel);
    if (endpoint.length) groups.push(group("custom", endpoint.map(id => ({ value: `custom:${id}`, label: id }))));
  }
  groups.push(group("device", DEVICE_MODELS.map(model => ({ value: `device:${model.id}`, label: model.name }))));
  return groups;
}

/** Read-only discovery with an explicit consumer lifetime and live selection snapshot. */
export class ModelCatalogSource {
  private detected: ModelDiscovery = {};
  private disposed = false;
  private generation = 0;

  constructor(
    private plugin: Pick<ComposerHost, "router" | "settings">,
    private claudeModel: () => string,
    private isMobile: boolean,
    private claudeModels?: Pick<ClaudeModelRegistry, "models" | "refresh">,
  ) {}

  selected(): string { return selectedModelValue(this.plugin.settings, this.claudeModel(), this.isMobile); }

  snapshot(): ModelChoiceGroup[] {
    const availableCli = this.isMobile ? [] : cliEntries(this.plugin.router()).filter(({ provider }) => provider.available?.()).map(({ backend }) => backend.id);
    return modelCatalog({ settings: this.plugin.settings, claudeModel: this.claudeModel(), isMobile: this.isMobile, availableCli, detected: this.detected, ...(this.claudeModels ? { claudeModels: this.claudeModels.models() } : {}) }, "picker");
  }

  async refresh(update: (groups: ModelChoiceGroup[]) => void, failed?: () => void): Promise<void> {
    const generation = ++this.generation;
    const router = this.plugin.router();
    const jobs: Promise<void>[] = [];
    const load = <K extends keyof ModelDiscovery>(key: K, read: () => Promise<NonNullable<ModelDiscovery[K]>>): void => {
      jobs.push((async () => {
        try {
          const models = await read();
          if (this.disposed || generation !== this.generation) return;
          this.detected[key] = models;
          update(this.snapshot());
        } catch { if (!this.disposed && generation === this.generation) failed?.(); }
      })());
    };
    const claudeModels = this.claudeModels;
    if (claudeModels) {
      jobs.push(claudeModels.refresh().then(changed => {
        if (changed && !this.disposed && generation === this.generation) update(this.snapshot());
      }));
    }
    if (router.ollama?.listModels) load("ollama", () => router.ollama.listModels());
    if (this.plugin.settings.openaiCompatHost.trim() && router.openaiCompat?.listModels) load("endpoint", () => router.openaiCompat.listModels());
    if (!this.isMobile) {
      if (router.codexCli?.available?.()) load("codex", () => router.codexCli.listModels());
      if (router.opencodeCli?.available?.()) load("opencode", () => router.opencodeCli.listModels());
      if (router.agyCli?.available?.()) load("agy", () => router.agyCli.listModels());
    }
    await Promise.all(jobs);
  }

  dispose(): void { this.disposed = true; ++this.generation; }
}

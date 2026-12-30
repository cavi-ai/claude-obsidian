// Provider-neutral model catalog. A provider adapter reports its models and the optional request
// fields each one accepts; pickers, request shaping and the context gauge read them from here.

export type ThinkingMode = "adaptive" | "always" | "budget" | "none";

/** The optional request fields a model accepts, as its provider reported them. */
export interface ModelCapabilities {
  /** Sampling parameters such as `temperature` are accepted. */
  temperature: boolean;
  /** How thinking is requested: adaptive, always on, a token budget, or not at all. */
  thinking: ThinkingMode;
  /** The model also accepts a thinking budget alongside its preferred adaptive mode. */
  alsoSupportsThinkingBudget?: true;
  /** Accepted effort levels in increasing order; empty when the model takes none. */
  effortLevels: readonly string[];
  /** The request value that turns adaptive thinking off. */
  thinkingOff?: "disabled" | "between_tools";
  /** Whether the provider can run web searches for the model itself; unset when it did not say. */
  serverWebSearch?: boolean;
}

/** A model no provider described is sent the required fields only. */
export const UNREPORTED: ModelCapabilities = { temperature: false, thinking: "none", effortLevels: [] };

const THINKING_MODES: readonly string[] = ["adaptive", "always", "budget", "none"];
const THINKING_OFF: readonly string[] = ["disabled", "between_tools"];

/** The requested effort when the model accepts it, else its "high", else its top level; null when it takes none. */
export function clampEffort(caps: ModelCapabilities, requested: string): string | null {
  const levels = caps.effortLevels;
  if (levels.length === 0) return null;
  if (levels.includes(requested)) return requested;
  return levels.includes("high") ? "high" : levels[levels.length - 1]!;
}

/** With thinking off, levels above "high" are sent as "high": providers reject them on some models. */
export function effortWithThinkingOff(caps: ModelCapabilities, effort: string): string {
  const ceiling = caps.effortLevels.indexOf("high");
  return ceiling >= 0 && caps.effortLevels.indexOf(effort) > ceiling ? "high" : effort;
}

export interface ModelInfo {
  id: string;
  label: string;
  /** ISO release time. */
  created?: string;
  /** Input context window in tokens. */
  contextWindow?: number;
  /** Largest output token limit the model accepts. */
  maxOutput?: number;
  capabilities?: ModelCapabilities;
}

export interface ListedModel {
  id: string;
  label: string;
  hint?: string;
}

/** One provider's side of the catalog. */
export interface ModelSource {
  /** Changes with the credential or endpoint; null when no credential is configured. */
  identity(): string | null;
  /** Whether a picker may discover models before a request has been routed to this provider. */
  canDiscover?(): boolean;
  /** Names the endpoint without its credential; null when there is none. */
  scope(): string | null;
  list(): Promise<ModelInfo[]>;
  /** Maps the ids a provider accepts for one model, such as a dated snapshot, to a single id. */
  canonicalId?(modelId: string): string;
}

export interface CatalogSnapshot {
  scope: string;
  models: ModelInfo[];
}

/** Keeps the last reported models on this device, so they are known before the provider answers. */
export interface CatalogStore {
  load(): unknown;
  save(snapshot: CatalogSnapshot): void;
}

export interface ModelCatalogDeps {
  source: ModelSource;
  /** Choices offered until the source has answered for the current identity. */
  baseline: ListedModel[];
  /** Orders the picker list from what the source reported and the baseline. */
  merge(reported: ModelInfo[], baseline: ListedModel[]): ListedModel[];
  store?: CatalogStore;
}

/** A reported list older than this is fetched again on the next refresh, so models released mid-session appear. */
const STALE_AFTER_MS = 10 * 60_000;

export class ModelCatalog {
  private listed: ListedModel[];
  private loadedFor: string | null = null;
  private loadedAt = 0;
  private inflight: { identity: string; promise: Promise<boolean> } | null = null;
  private reported: CatalogSnapshot | null;

  constructor(private deps: ModelCatalogDeps) {
    this.listed = deps.baseline;
    this.reported = readSnapshot(deps.store?.load());
  }

  /** Picker choices: the reported list for the current identity, else the baseline. */
  models(): ListedModel[] {
    return this.loadedFor && this.deps.source.canDiscover?.() !== false && this.loadedFor === this.deps.source.identity() ? this.listed : this.deps.baseline;
  }

  /** What the provider at the current endpoint reported about a model. */
  info(modelId: string): ModelInfo | undefined {
    const reported = this.reported;
    if (!reported || reported.scope !== this.deps.source.scope()) return undefined;
    const id = modelId.trim();
    const canonical = (value: string): string => this.deps.source.canonicalId?.(value) ?? value;
    return reported.models.find((model) => model.id === id) ?? reported.models.find((model) => canonical(model.id) === canonical(id));
  }

  capabilities(modelId: string): ModelCapabilities {
    return this.info(modelId)?.capabilities ?? UNREPORTED;
  }

  /** Discover capabilities before a caller snapshots the request fields for a turn. */
  async capabilitiesForRequest(modelId: string): Promise<ModelCapabilities> {
    await this.refresh(true);
    return this.capabilities(modelId);
  }

  contextWindow(modelId: string): number | undefined {
    return this.info(modelId)?.contextWindow;
  }

  /** Resolves true when the picker list or the reported facts changed. Only reuses a list for the same credential and endpoint. */
  refresh(forRequest = false): Promise<boolean> {
    if (!forRequest && this.deps.source.canDiscover?.() === false) return Promise.resolve(false);
    const identity = this.deps.source.identity();
    const invalidated = this.loadedFor !== null && identity !== this.loadedFor;
    if (invalidated) {
      this.listed = this.deps.baseline;
      this.loadedFor = null;
    }
    if (identity === null) return Promise.resolve(invalidated);
    if (identity === this.loadedFor && Date.now() - this.loadedAt < STALE_AFTER_MS) return Promise.resolve(false);
    if (this.inflight?.identity === identity) return this.inflight.promise;
    const promise = this.load(identity).then((changed) => changed || invalidated);
    this.inflight = { identity, promise };
    return promise;
  }

  private async load(identity: string): Promise<boolean> {
    try {
      const reported = await this.deps.source.list();
      if (this.deps.source.identity() !== identity || reported.length === 0) return false;
      const next = this.deps.merge(reported, this.deps.baseline);
      let changed = identity !== this.loadedFor || !sameList(this.listed, next);
      this.listed = next;
      this.loadedFor = identity;
      this.loadedAt = Date.now();
      const scope = this.deps.source.scope();
      if (scope !== null) {
        const snapshot: CatalogSnapshot = { scope, models: reported };
        if (JSON.stringify(snapshot) !== JSON.stringify(this.reported)) {
          this.reported = snapshot;
          this.deps.store?.save(snapshot);
          changed = true;
        }
      }
      return changed;
    } catch {
      return false;
    } finally {
      if (this.inflight?.identity === identity) this.inflight = null;
    }
  }
}

function sameList(a: ListedModel[], b: ListedModel[]): boolean {
  return a.length === b.length && a.every((model, i) => model.id === b[i]!.id && model.label === b[i]!.label);
}

function isStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function readCapabilities(raw: unknown): ModelCapabilities | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { temperature, thinking, effortLevels, thinkingOff, alsoSupportsThinkingBudget, serverWebSearch } = raw as Record<string, unknown>;
  if (typeof temperature !== "boolean" || typeof thinking !== "string" || !THINKING_MODES.includes(thinking)) return undefined;
  if (!isStrings(effortLevels)) return undefined;
  return {
    temperature,
    thinking: thinking as ThinkingMode,
    effortLevels,
    ...(thinking === "adaptive" && alsoSupportsThinkingBudget === true ? { alsoSupportsThinkingBudget: true } : {}),
    ...(typeof thinkingOff === "string" && THINKING_OFF.includes(thinkingOff) ? { thinkingOff: thinkingOff as "disabled" | "between_tools" } : {}),
    ...(typeof serverWebSearch === "boolean" ? { serverWebSearch } : {}),
  };
}

function readModel(raw: unknown): ModelInfo | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { id, label, created, contextWindow, maxOutput, capabilities } = raw as Record<string, unknown>;
  if (typeof id !== "string" || id === "" || typeof label !== "string") return null;
  const caps = readCapabilities(capabilities);
  return {
    id,
    label,
    ...(typeof created === "string" ? { created } : {}),
    ...(typeof contextWindow === "number" && contextWindow > 0 ? { contextWindow } : {}),
    ...(typeof maxOutput === "number" && maxOutput > 0 ? { maxOutput } : {}),
    ...(caps ? { capabilities: caps } : {}),
  };
}

function readSnapshot(raw: unknown): CatalogSnapshot | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { scope, models } = raw as Record<string, unknown>;
  if (typeof scope !== "string" || !Array.isArray(models)) return null;
  return { scope, models: models.map(readModel).filter((model): model is ModelInfo => model !== null) };
}

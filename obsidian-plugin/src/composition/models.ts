// Wires the model catalog: the Anthropic adapter is asked only on the direct API backends with a credential.

import type ClaudeCompanionPlugin from "../main";
import { CLAUDE_MODELS } from "../claude/models";
import { mergeModelLists, parseModelList, undatedModelId } from "../claude/modelList";
import { ModelCatalog } from "../models/catalog";

export type ModelsHost = Pick<ClaudeCompanionPlugin, "app" | "router" | "settings">;

const STORE_KEY = "companion-model-catalog";

export function buildClaudeModels(host: ModelsHost): ModelCatalog {
  const backendUsesApi = (): boolean => host.settings.chatBackend === "auto" || host.settings.chatBackend === "claude";
  return new ModelCatalog({
    source: {
      identity: () => (backendUsesApi() ? host.router().anthropic.modelsIdentity() : null),
      scope: () => host.router().anthropic.modelsScope(),
      list: async () => parseModelList(await host.router().anthropic.listModels()),
      canonicalId: undatedModelId,
    },
    baseline: CLAUDE_MODELS,
    merge: mergeModelLists,
    store: {
      load: () => host.app.loadLocalStorage(STORE_KEY) as unknown,
      save: (snapshot) => host.app.saveLocalStorage(STORE_KEY, snapshot),
    },
  });
}

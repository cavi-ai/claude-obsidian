import { reportedCatalog } from "./modelsApi";

const catalog = reportedCatalog();

/** A plugin `claudeModels()` accessor: the curated picker list, with the limits and request fields of MODELS_API_RESPONSE. */
export const curatedModels = () => catalog;

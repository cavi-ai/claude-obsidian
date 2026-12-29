import { describe, it, expect } from "vitest";
import { detectedOllamaChoice, distinctModels, mergeDetectedModels, ollamaKey } from "../src/providers/localModels";
import { DEFAULT_SETTINGS } from "../src/types";

describe("Ollama detection", () => {
  it("replaces only an unavailable initial choice on Detect", () => {
    const initial = DEFAULT_SETTINGS.ollamaModel;
    const models = new Map([["qwen:4b", ["completion"]]]);
    expect(detectedOllamaChoice(models, initial, initial)).toBe("qwen:4b");
    expect(detectedOllamaChoice(new Map([...models, [initial + ":latest", ["completion"]]]), initial, initial)).toBe(initial);
    expect(detectedOllamaChoice(models, "saved:tag", initial)).toBe("saved:tag");
    expect(detectedOllamaChoice(new Map(), initial, initial)).toBe(initial);
    expect(detectedOllamaChoice(new Map([["embed:latest", ["embedding"]], ["unknown:latest", []]]), initial, initial)).toBe(initial);
  });
  it("preserves tagged variants and ports and uses the saved spelling once", () => {
    const name = "example.test:8080/org/model";
    expect(mergeDetectedModels([name, name + ":latest", name + ":4b"], name + ":latest", ollamaKey))
      .toEqual([name + ":latest", name + ":4b"]);
  });
});

describe("distinctModels", () => {
  it("keeps label suffixes unique across repeated normalization", () => {
    const models = distinctModels([
      { id: "alpha", label: "Alpha" },
      { id: "other", label: "Alpha · snap" },
      { id: "another", label: "ALPHA · SNAP (2)" },
      { id: "snap", label: "Alpha" },
    ]);
    expect(models.slice(0, 3).map(model => model.label)).toEqual(["Alpha", "Alpha · snap", "ALPHA · SNAP (2)"]);
    expect(new Set(models.map(model => model.label.toLowerCase())).size).toBe(models.length);
    expect(distinctModels(models)).toEqual(models);
  });
});

describe("mergeDetectedModels", () => {
  it("returns the detected list unchanged when it already holds the configured model", () => {
    expect(mergeDetectedModels(["a", "b"], "b")).toEqual(["a", "b"]);
  });

  it("puts a configured model the server did not report first, so it stays selectable", () => {
    expect(mergeDetectedModels(["a", "b"], "c")).toEqual(["c", "a", "b"]);
  });

  it("falls back to the configured model alone when nothing was detected", () => {
    expect(mergeDetectedModels([], "c")).toEqual(["c"]);
  });

  it("ignores an empty or whitespace configured model", () => {
    expect(mergeDetectedModels(["a"], "")).toEqual(["a"]);
    expect(mergeDetectedModels(["a"], "   ")).toEqual(["a"]);
    expect(mergeDetectedModels([], "")).toEqual([]);
  });

  it("trims the configured model and dedupes against a padded detected entry", () => {
    expect(mergeDetectedModels(["a"], " a ")).toEqual(["a"]);
  });

  it("drops blank and duplicate detected entries", () => {
    expect(mergeDetectedModels(["a", "", "a", "b"], "")).toEqual(["a", "b"]);
  });
});

import { describe, it, expect } from "vitest";
import { defaultChatControls, knobVisibility, shapeRequest, type ChatControls } from "../src/claude/chatControls";
import { capsOf } from "./fakes/modelsApi";

const ctl = (over: Partial<ChatControls>): ChatControls => ({ ...defaultChatControls("claude-opus-4-8"), ...over });
/** Shape a request with the fields the Models API reports for the selected model. */
const shape = (over: Partial<ChatControls>, fallbackMaxTokens = 4096) => {
  const controls = ctl(over);
  return shapeRequest(controls, fallbackMaxTokens, capsOf(controls.model));
};

describe("shapeRequest — max tokens", () => {
  it("uses the per-message override when set, else the fallback", () => {
    expect(shape({ model: "claude-sonnet-4-6", maxTokens: 9000 }).maxTokens).toBe(9000);
    expect(shape({ model: "claude-sonnet-4-6", maxTokens: null }).maxTokens).toBe(4096);
  });
});

describe("shapeRequest — thinking", () => {
  it("adaptive model + thinking on → adaptive + summarized display", () => {
    const s = shape({ model: "claude-opus-4-8", thinking: true, showThinking: true });
    expect(s.thinking).toEqual({ type: "adaptive" });
    expect(s.thinkingDisplay).toBe("summarized");
  });
  it("adaptive model + thinking on + showThinking off → omitted display", () => {
    const s = shape({ model: "claude-opus-4-8", thinking: true, showThinking: false });
    expect(s.thinkingDisplay).toBe("omitted");
  });
  it("adaptive model + thinking off → explicitly disabled", () => {
    const s = shape({ model: "claude-sonnet-4-6", thinking: false });
    expect(s.thinking).toEqual({ type: "disabled" });
  });
  it("Sonnet 5.5 + thinking off → bare between_tools, effort clamped to high", () => {
    const s = shape({ model: "claude-sonnet-5-5", thinking: false, showThinking: true, effort: "max" });
    expect(s.thinking).toEqual({ type: "between_tools" });
    expect(s.thinkingDisplay).toBeUndefined();
    expect(s.outputConfig).toEqual({ effort: "high" });
  });
  it("Sonnet 5.5 + thinking on keeps max effort", () => {
    const s = shape({ model: "claude-sonnet-5-5", thinking: true, effort: "max" });
    expect(s.thinking).toEqual({ type: "adaptive" });
    expect(s.outputConfig).toEqual({ effort: "max" });
  });
  it("Haiku 5.5 + thinking on → adaptive with the requested effort, no temperature", () => {
    const s = shape({ model: "claude-haiku-5-5", thinking: true, effort: "xhigh", temperature: 0.3 });
    expect(s.thinking).toEqual({ type: "adaptive" });
    expect(s.outputConfig).toEqual({ effort: "xhigh" });
    expect(s.temperature).toBeUndefined();
  });
  it("Haiku 5.5 + thinking off → disabled, effort clamped to high, no temperature", () => {
    const s = shape({ model: "claude-haiku-5-5", thinking: false, effort: "max", temperature: 0.3 });
    expect(s.thinking).toEqual({ type: "disabled" });
    expect(s.outputConfig).toEqual({ effort: "high" });
    expect(s.temperature).toBeUndefined();
  });
  it("always-thinking model + thinking off → no thinking field (disabled would 400), effort still sent", () => {
    for (const model of ["claude-opus-5-6", "claude-opus-5-5", "claude-fable-5-1"]) {
      const s = shape({ model, thinking: false, effort: "medium" });
      expect(s.thinking).toBeUndefined();
      expect(s.outputConfig).toEqual({ effort: "medium" });
    }
  });
  it("always-thinking model keeps xhigh effort with the Think toggle off", () => {
    expect(shape({ model: "claude-opus-5-5", thinking: false, effort: "xhigh" }).outputConfig).toEqual({ effort: "xhigh" });
  });
  it("always-thinking model + show reasoning → adaptive with summarized display", () => {
    const s = shape({ model: "claude-fable-5-1", thinking: true, showThinking: true });
    expect(s.thinking).toEqual({ type: "adaptive" });
    expect(s.thinkingDisplay).toBe("summarized");
  });
  it("budget model + thinking on → enabled with budget < max_tokens, ≥ 1024", () => {
    const s = shape({ model: "claude-sonnet-4-5", thinking: true, maxTokens: 8000 });
    expect(s.thinking?.type).toBe("enabled");
    const b = (s.thinking as { budget_tokens: number }).budget_tokens;
    expect(b).toBeGreaterThanOrEqual(1024);
    expect(b).toBeLessThan(8000);
  });
  it("budget model at the floor → budget still < max_tokens", () => {
    const b = (shape({ model: "claude-sonnet-4-5", thinking: true, maxTokens: 1025 }).thinking as { budget_tokens: number }).budget_tokens;
    expect(b).toBeGreaterThanOrEqual(1024);
    expect(b).toBeLessThan(1025);
  });
  it("budget model with max_tokens too small → omits thinking instead of sending an invalid budget", () => {
    // budget_tokens must be ≥ 1024 and < max_tokens, so nothing valid fits at ≤ 1024.
    expect(shape({ model: "claude-sonnet-4-5", thinking: true, maxTokens: 1024 }).thinking).toBeUndefined();
    expect(shape({ model: "claude-sonnet-4-5", thinking: true, maxTokens: 512 }).thinking).toBeUndefined();
  });
  it("Haiku 4.5 + thinking on → a token budget and no effort", () => {
    const s = shape({ model: "claude-haiku-4-5", thinking: true, maxTokens: 8000 });
    expect(s.thinking?.type).toBe("enabled");
    expect(s.outputConfig).toBeUndefined();
  });
  it("a model the provider did not report → no thinking, effort or temperature", () => {
    const on = shape({ model: "my-local-llama", thinking: true, effort: "high" });
    expect(on.thinking).toBeUndefined();
    expect(on.outputConfig).toBeUndefined();
    expect(shape({ model: "my-local-llama", thinking: false, temperature: 0.3 }).temperature).toBeUndefined();
  });
});

describe("shapeRequest — effort", () => {
  it("sends the requested effort when the model accepts it", () => {
    expect(shape({ model: "claude-opus-4-8", thinking: true, effort: "max" }).outputConfig).toEqual({ effort: "max" });
    expect(shape({ model: "claude-sonnet-4-6", thinking: true, effort: "max" }).outputConfig).toEqual({ effort: "max" });
  });
  it("replaces a level the model does not accept with high", () => {
    expect(shape({ model: "claude-sonnet-4-6", thinking: true, effort: "xhigh" }).outputConfig).toEqual({ effort: "high" });
  });
  it("clamps to high when thinking is turned off", () => {
    expect(shape({ model: "claude-opus-5", thinking: false, effort: "max" }).outputConfig).toEqual({ effort: "high" });
    expect(shape({ model: "claude-opus-5", thinking: true, effort: "max" }).outputConfig).toEqual({ effort: "max" });
  });
  it("omits effort for models that don't support it", () => {
    expect(shape({ model: "claude-haiku-4-5", effort: "high" }).outputConfig).toBeUndefined();
  });
});

describe("shapeRequest — temperature gating", () => {
  it("sends temperature only when the model accepts it and thinking is off", () => {
    expect(shape({ model: "claude-sonnet-4-6", temperature: 0.3, thinking: false }).temperature).toBe(0.3);
  });
  it("drops temperature on models that reject it (Opus 4.8)", () => {
    expect(shape({ model: "claude-opus-4-8", temperature: 0.3, thinking: false }).temperature).toBeUndefined();
  });
  it("drops temperature on Sonnet 5", () => {
    expect(shape({ model: "claude-sonnet-5", temperature: 0.3, thinking: false }).temperature).toBeUndefined();
  });
  it("drops temperature when thinking is on", () => {
    expect(shape({ model: "claude-sonnet-4-6", temperature: 0.3, thinking: true }).temperature).toBeUndefined();
  });
  it("drops temperature when user left it at default (null)", () => {
    expect(shape({ model: "claude-sonnet-4-6", temperature: null }).temperature).toBeUndefined();
  });
});

describe("knobVisibility", () => {
  const vis = (model: string, thinking: boolean) => knobVisibility(capsOf(model), ctl({ model, thinking }));
  it("adaptive model shows effort and reasoning only while Think is on", () => {
    expect(vis("claude-opus-5", false)).toEqual({ think: true, effort: false, showReasoning: false });
    expect(vis("claude-opus-5", true)).toEqual({ think: true, effort: true, showReasoning: true });
  });
  it("always-thinking model shows effort even with Think off", () => {
    expect(vis("claude-opus-5-5", false)).toEqual({ think: true, effort: true, showReasoning: false });
    expect(vis("claude-fable-5-1", true)).toEqual({ think: true, effort: true, showReasoning: true });
  });
  it("Haiku 5.5 shows Think, and effort and reasoning while Think is on", () => {
    expect(vis("claude-haiku-5-5", false)).toEqual({ think: true, effort: false, showReasoning: false });
    expect(vis("claude-haiku-5-5", true)).toEqual({ think: true, effort: true, showReasoning: true });
  });
  it("Haiku 4.5 shows Think with no effort or reasoning toggle", () => {
    expect(vis("claude-haiku-4-5", true)).toEqual({ think: true, effort: false, showReasoning: false });
  });
  it("model without thinking shows no thinking knobs", () => {
    expect(vis("some-custom-model", true)).toEqual({ think: false, effort: false, showReasoning: false });
  });
});

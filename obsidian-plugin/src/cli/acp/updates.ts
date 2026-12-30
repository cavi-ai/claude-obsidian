// Maps an agent's session updates to chat events and its permission requests to what the user is asked. Pure.

import type { AgentAction } from "../backends/types";
import type { CliEvent } from "../streamJson";
import type { PermissionOption, SessionUpdate, ToolCallContent, ToolCallPatch } from "./protocol";

function contentText(item: ToolCallContent): string {
  if (item.type === "diff") return `${item.path}\n${item.oldText ? `--- before\n${item.oldText}\n` : ""}+++ after\n${item.newText}`;
  return item.type === "content" && item.content.type === "text" ? item.content.text : "";
}

const json = (value: unknown): string => (typeof value === "string" ? value : JSON.stringify(value, null, 2));

/** The tool calls of one session, merged from their partial updates. */
export class TurnUpdates {
  private readonly calls = new Map<string, ToolCallPatch>();
  private readonly finished = new Set<string>();
  private messageId: string | null = null;

  events(update: SessionUpdate): CliEvent[] {
    switch (update.sessionUpdate) {
      case "agent_message_chunk": {
        if (update.content.type !== "text") return [];
        const next = update.messageId ?? null;
        const separate = next !== null && this.messageId !== null && next !== this.messageId;
        this.messageId = next;
        return [{ kind: "text", delta: separate ? `\n\n${update.content.text}` : update.content.text }];
      }
      case "agent_thought_chunk":
        return update.content.type === "text" ? [{ kind: "thinking", delta: update.content.text }] : [];
      case "tool_call":
      case "tool_call_update":
        return this.toolEvents(update);
      default:
        return [];
    }
  }

  /** The start event of a call not seen before, and its result once the call ends. */
  toolEvents(patch: ToolCallPatch): CliEvent[] {
    const known = this.calls.get(patch.toolCallId);
    const changes = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined && value !== null));
    const call: ToolCallPatch = { ...known, ...changes, toolCallId: patch.toolCallId };
    this.calls.set(call.toolCallId, call);
    this.messageId = null;
    const events: CliEvent[] = [];
    if (!known) events.push({ kind: "toolUse", block: { type: "tool_use", id: call.toolCallId, name: call.title || "tool", input: inputOf(call) } });
    if ((call.status === "completed" || call.status === "failed") && !this.finished.has(call.toolCallId)) {
      this.finished.add(call.toolCallId);
      const text = (call.content ?? []).map(contentText).filter(Boolean).join("\n");
      events.push({ kind: "toolResult", id: call.toolCallId, content: text || (call.rawOutput === undefined ? "" : json(call.rawOutput)), isError: call.status === "failed" });
    }
    return events;
  }

  /** What the user decides on: the action's paths, content and raw input in full, next to the agent's own title. */
  action(agent: string, id: string): AgentAction {
    const call = this.calls.get(id);
    const detail = [
      (call?.locations ?? []).map(({ path }) => path).join("\n"),
      ...(call?.content ?? []).map(contentText),
      call?.rawInput === undefined ? "" : json(call.rawInput),
    ].filter(Boolean).join("\n\n");
    return { agent, title: call?.title || "Unnamed action", kind: call?.kind || "other", detail };
  }
}

function inputOf(call: ToolCallPatch): Record<string, unknown> {
  if (call.rawInput && typeof call.rawInput === "object" && !Array.isArray(call.rawInput)) return call.rawInput as Record<string, unknown>;
  const path = call.locations?.[0]?.path;
  return path ? { path } : {};
}

/** The option for a single decision. An approval is never widened to a standing one; undefined when the agent offers no single approval. */
export function optionFor(options: PermissionOption[], allowed: boolean): PermissionOption | undefined {
  const of = (kind: string): PermissionOption | undefined => options.find((option) => option.kind === kind);
  return allowed ? of("allow_once") : of("reject_once") ?? of("reject_always");
}

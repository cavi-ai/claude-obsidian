// stdio MCP transport: spawn a local server process and speak newline-delimited
// JSON-RPC over its stdin/stdout. Desktop only — Obsidian's Electron renderer
// exposes Node, mobile does not. Like mcp/server.ts, child_process types are
// inline import() references and the runtime module comes from window.require,
// so this file loads safely on mobile (only ever called behind a desktop gate).

import type { JsonRpcResponse } from "./protocol";
import type { McpTransport } from "./client";

type ChildProcess = import("node:child_process").ChildProcessWithoutNullStreams;

/**
 * A stdio server that accepts a request but never replies must not wedge the
 * agent turn forever. 60s is generous for a local process while still bounded.
 */
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_STDOUT_BUFFER_BYTES = 5 * 1024 * 1024;

export async function createStdioMcpTransport(command: string, args: string[]): Promise<McpTransport> {
  const { spawn } = (window as { require: (m: string) => typeof import("node:child_process") }).require("child_process");
  const child: ChildProcess = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"] });

  let buffer = "";
  let bufferBytes = 0;
  let stderrTail = "";
  let exited = false;
  let overflowed = false;
  const pending = new Map<string | number, { resolve: (r: JsonRpcResponse) => void; reject: (e: Error) => void; timer: number }>();

  const failAll = (message: string): void => {
    for (const { reject, timer } of pending.values()) {
      window.clearTimeout(timer);
      reject(new Error(message));
    }
    pending.clear();
  };

  const killChild = (): void => {
    if (exited || child.killed) return;
    try {
      child.kill();
    } catch {
      // Process may already have exited or be unreachable.
    }
  };

  child.stdin.on("error", (err) => {
    failAll(`MCP server stdin failed: ${err.message}`);
  });
  child.stderr.on("data", (chunk: Buffer) => {
    stderrTail = (stderrTail + chunk.toString()).slice(-500);
  });
  child.on("error", (err) => failAll(`MCP server process failed: ${err.message}`));
  child.on("exit", (code) => {
    exited = true;
    if (pending.size > 0) failAll(`MCP server exited (code ${code ?? "?"}).${stderrTail.trim() ? ` ${stderrTail.trim()}` : ""}`);
  });
  child.stdout.on("data", (chunk: Buffer) => {
    if (overflowed) return;
    bufferBytes += chunk.length;
    if (bufferBytes > MAX_STDOUT_BUFFER_BYTES) {
      overflowed = true;
      buffer = "";
      bufferBytes = 0;
      failAll(`MCP server stdout exceeded ${MAX_STDOUT_BUFFER_BYTES} byte buffer limit.`);
      killChild();
      return;
    }
    buffer += chunk.toString();
    let drained = false;
    for (;;) {
      const nl = buffer.indexOf("\n");
      if (nl === -1) break;
      drained = true;
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      let message: JsonRpcResponse;
      try {
        message = JSON.parse(line) as JsonRpcResponse;
      } catch (e) {
        console.debug("Claude Companion: stdio transport JSON parse failed", e);
        continue; // server logs on stdout are not protocol messages
      }
      if (message.id === undefined || message.id === null) continue; // server notification
      const waiter = pending.get(message.id);
      if (waiter) {
        pending.delete(message.id);
        window.clearTimeout(waiter.timer);
        waiter.resolve(message);
      }
    }
    if (drained) {
      bufferBytes = buffer.length === 0 ? 0 : Buffer.byteLength(buffer, "utf8");
    }
  });

  return {
    send(message) {
      return new Promise<JsonRpcResponse | null>((resolve, reject) => {
        const isRequest = message.id !== undefined && message.id !== null;
        if (isRequest) {
          const timer = window.setTimeout(() => {
            pending.delete(message.id!);
            reject(new Error(`MCP server did not reply to ${String(message.method)} within ${REQUEST_TIMEOUT_MS / 1000}s.`));
          }, REQUEST_TIMEOUT_MS);
          pending.set(message.id!, { resolve, reject, timer });
        }
        try {
          child.stdin.write(`${JSON.stringify(message)}\n`, (err) => {
            if (err) {
              if (isRequest) {
                const waiter = pending.get(message.id!);
                if (waiter) window.clearTimeout(waiter.timer);
                pending.delete(message.id!);
              }
              reject(err);
              return;
            }
            if (!isRequest) {
              resolve(null);
            }
          });
        } catch (err) {
          if (isRequest) {
            const waiter = pending.get(message.id!);
            if (waiter) window.clearTimeout(waiter.timer);
            pending.delete(message.id!);
          }
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      });
    },
    async close() {
      // Settle in-flight requests so a caller awaiting a reply isn't left hanging
      // when a settings change (or unload) tears the session down mid-call.
      failAll("MCP server connection closed.");
      killChild();
    },
  };
}

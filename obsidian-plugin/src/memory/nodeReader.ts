// Node-backed file ports for the sessions Claude Code and Codex record.
//
// DESKTOP-ONLY: this module imports node builtins (fs/os/path). It must be
// reached via a lazy `await import("./nodeReader")` behind a Platform.isMobile
// guard — never statically imported — or the plugin fails to load on mobile,
// where these builtins don't exist. The pure discovery logic lives in
// sessions.ts (no Node), which is safe to import anywhere.

import type { RolloutFiles } from "./readers/codex";
import type { SessionFile, SessionFiles } from "./sessions";

// Node builtins are pulled in at runtime via Electron's `window.require` rather
// than a static `import`, so the bundle never references them — that's what keeps
// the plugin loadable on mobile. This module only runs on desktop (it's reached
// through a lazy `await import()` behind a Platform.isMobile guard), where
// `window.require` exists.
const nodeRequire = (window as { require: (m: string) => unknown }).require;
const nodeFs = nodeRequire("node:fs/promises") as typeof import("node:fs/promises");
const nodeOs = nodeRequire("node:os") as typeof import("node:os");
const nodePath = nodeRequire("node:path") as typeof import("node:path");
const nodeProcess = nodeRequire("node:process") as typeof import("node:process");

/** Absolute ~/.claude/projects root for the current user. */
export function defaultProjectsRoot(): string {
  return nodePath.join(nodeOs.homedir(), ".claude", "projects");
}

/** Real reader over the local filesystem (Electron/node). */
export const nodeSessionFiles: SessionFiles = {
  async listFiles(projectDir: string): Promise<SessionFile[]> {
    let names: string[];
    try {
      names = await nodeFs.readdir(projectDir);
    } catch (e) {
      console.debug("Claude Companion: session dir read failed", e);
      return []; // dir absent → no sessions for this vault
    }
    const out: SessionFile[] = [];
    for (const name of names) {
      if (!name.endsWith(".jsonl")) continue;
      const path = nodePath.join(projectDir, name);
      try {
        const s = await nodeFs.stat(path);
        out.push({ id: name.replace(/\.jsonl$/, ""), path, mtimeMs: s.mtimeMs });
      } catch (e) {
        console.debug("Claude Companion: session file stat failed", e);
      }
    }
    return out;
  },
  read(path: string): Promise<string> {
    return nodeFs.readFile(path, "utf8");
  },
};

/** Codex's sessions folder: under CODEX_HOME when it is set, otherwise ~/.codex. */
export function codexSessionsRoot(): string {
  return nodePath.join(nodeProcess.env.CODEX_HOME || nodePath.join(nodeOs.homedir(), ".codex"), "sessions");
}

export const nodeRolloutFiles: RolloutFiles = {
  async list(root) {
    try {
      const names = await nodeFs.readdir(root, { recursive: true });
      return names.filter((name) => /^rollout-.*\.jsonl$/.test(nodePath.basename(name))).map((name) => nodePath.join(root, name));
    } catch (e) {
      console.debug("Claude Companion: Codex sessions folder read failed", e);
      return [];
    }
  },
  async firstLine(path) {
    const handle = await nodeFs.open(path);
    try {
      const { value } = await handle.readLines()[Symbol.asyncIterator]().next();
      return value ?? "";
    } finally {
      await handle.close();
    }
  },
  read: (path) => nodeFs.readFile(path, "utf8"),
  mtimeMs: async (path) => (await nodeFs.stat(path)).mtimeMs,
};

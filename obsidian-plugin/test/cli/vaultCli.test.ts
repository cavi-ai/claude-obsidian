import { afterEach, describe, expect, it } from "vitest";
import http from "node:http";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { COMPANION_VAULT_CLI_SOURCE, companionDataDir, vaultCliScriptPath } from "../../src/cli/vaultCli";
import { COMPANION_APP_DIR, companionDataDir as sharedCompanionDataDir } from "../../src/integrations/bridgePaths";
import { GLOBAL_SKILL_HOSTS, buildCompanionVaultSkillMd } from "../../src/integrations/skillTemplate";

const execFileAsync = promisify(execFile);

interface RecordedCall {
  method: string;
  params: Record<string, unknown>;
}

const tempDirs: string[] = [];
const servers: http.Server[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "companion-vault-cli-"));
  tempDirs.push(dir);
  return dir;
}

async function startMockMcpBridge(
  token: string,
  recorded: RecordedCall[],
  options: { initializeResponse?: object; notificationStatus?: number } = {},
) {
  let activeSession = "sess-1";
  let staleOnce = false;
  const server = http.createServer((req, res) => {
    const auth = req.headers.authorization;
    if (auth !== `Bearer ${token}`) {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "unauthorized" }));
      return;
    }
    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      const msg = JSON.parse(body || "{}") as { id?: string | number; method: string; params?: Record<string, unknown> };
      recorded.push({ method: msg.method, params: msg.params ?? {} });

      if (msg.method === "initialize") {
        res.writeHead(200, { "content-type": "application/json", "mcp-session-id": activeSession });
        res.end(JSON.stringify(options.initializeResponse ?? {
          jsonrpc: "2.0",
          id: msg.id,
          result: { protocolVersion: "2025-06-18", serverInfo: { name: "companion-mock", version: "1.0.0" }, capabilities: {} },
        }));
        return;
      }

      if (msg.method === "notifications/initialized") {
        res.writeHead(options.notificationStatus ?? 202);
        res.end();
        return;
      }

      if (staleOnce && req.headers["mcp-session-id"] === activeSession && msg.method === "tools/call") {
        staleOnce = false;
        activeSession = "sess-2";
        res.writeHead(404);
        res.end("session not found");
        return;
      }

      if (msg.method === "resources/read") {
        const uri = String(msg.params?.uri ?? "");
        res.writeHead(200, { "content-type": "application/json" });
        if (uri === "obsidian://memory") {
          res.end(JSON.stringify({
            jsonrpc: "2.0",
            id: msg.id,
            result: { contents: [{ uri, text: "# Memory\n- Prefers TypeScript." }] },
          }));
          return;
        }
        res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, error: { code: -32002, message: "resource not found" } }));
        return;
      }

      if (msg.method === "tools/call") {
        const name = String(msg.params?.name ?? "");
        const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
        res.writeHead(200, { "content-type": "application/json" });
        const payload = { called: name, args };
        res.end(JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          result: { content: [{ type: "text", text: JSON.stringify(payload) }], structuredContent: payload },
        }));
        return;
      }

      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: {} }));
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("failed to bind loopback server");
  return {
    url: `http://127.0.0.1:${address.port}/mcp`,
    triggerStaleSessionOnce: () => { staleOnce = true; },
  };
}

async function runCli(
  scriptPath: string,
  args: string[],
  env: Record<string, string | undefined>,
): Promise<{ code: number; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [scriptPath, ...args], {
      env: { ...process.env, ...env },
      timeout: 10_000,
    });
    return { code: 0, stdout, stderr };
  } catch (err) {
    const e = err as { code?: number; stdout?: string; stderr?: string };
    return { code: typeof e.code === "number" ? e.code : 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((resolve) => s.close(() => resolve()))));
  await Promise.all(tempDirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })));
});

describe("vaultCliScriptPath", () => {
  it("computes darwin, win32, and linux XDG paths", () => {
    expect(vaultCliScriptPath("darwin", "/Users/dev", {})).toBe("/Users/dev/Library/Application Support/Companion for Claude/bin/companion-vault.mjs");
    expect(vaultCliScriptPath("win32", "C:\\Users\\dev", { APPDATA: "C:\\Users\\dev\\AppData\\Roaming" })).toBe("C:\\Users\\dev\\AppData\\Roaming\\Companion for Claude\\bin\\companion-vault.mjs");
    expect(vaultCliScriptPath("linux", "/home/dev", { XDG_CONFIG_HOME: "/home/dev/.xdg" })).toBe("/home/dev/.xdg/Companion for Claude/bin/companion-vault.mjs");
    expect(vaultCliScriptPath("linux", "/home/dev", {})).toBe("/home/dev/.config/Companion for Claude/bin/companion-vault.mjs");
  });

  it("matches shared bridgePaths companionDataDir across darwin, win32, and linux XDG variants", () => {
    expect(COMPANION_APP_DIR).toBe("Companion for Claude");
    const cases: Array<{ platform: "darwin" | "win32" | "linux"; home: string; env: Record<string, string | undefined>; expectedDir: string; sep: string }> = [
      { platform: "darwin", home: "/Users/dev/", env: {}, expectedDir: "/Users/dev/Library/Application Support/Companion for Claude", sep: "/" },
      { platform: "win32", home: "C:\\Users\\dev", env: { APPDATA: "C:\\Users\\dev\\AppData\\Roaming\\" }, expectedDir: "C:\\Users\\dev\\AppData\\Roaming\\Companion for Claude", sep: "\\" },
      { platform: "win32", home: "C:\\Users\\dev", env: {}, expectedDir: "C:\\Users\\dev\\AppData\\Roaming\\Companion for Claude", sep: "\\" },
      { platform: "linux", home: "/home/dev/", env: {}, expectedDir: "/home/dev/.config/Companion for Claude", sep: "/" },
      { platform: "linux", home: "/home/dev", env: { XDG_CONFIG_HOME: "/xdg/config/" }, expectedDir: "/xdg/config/Companion for Claude", sep: "/" },
      { platform: "linux", home: "/home/dev", env: { XDG_CONFIG_HOME: "   " }, expectedDir: "/home/dev/.config/Companion for Claude", sep: "/" },
    ];
    for (const c of cases) {
      expect(companionDataDir(c.platform, c.home, c.env)).toBe(c.expectedDir);
      expect(sharedCompanionDataDir(c.platform, c.home, c.env)).toBe(c.expectedDir);
      expect(vaultCliScriptPath(c.platform, c.home, c.env)).toBe(`${c.expectedDir}${c.sep}bin${c.sep}companion-vault.mjs`);
    }
  });
});

describe("COMPANION_VAULT_CLI_SOURCE linux XDG blank fallback", () => {
  it("falls back to ~/.config when XDG_CONFIG_HOME is blank whitespace", async () => {
    const tmp = await makeTempDir();
    const script = path.join(tmp, "companion-vault.mjs");
    await fs.writeFile(script, COMPANION_VAULT_CLI_SOURCE, "utf8");
    const bootstrap = `Object.defineProperty(process, "platform", { value: "linux" }); await import(${JSON.stringify(script)});`;
    try {
      await execFileAsync(process.execPath, ["--input-type=module", "-e", bootstrap, "status", "--no-launch"], {
        env: { ...process.env, HOME: tmp, XDG_CONFIG_HOME: "   " },
        timeout: 10_000,
      });
      throw new Error("expected exit code 2");
    } catch (err) {
      const e = err as { code?: number; stdout?: string };
      expect(e.code).toBe(2);
      const parsed = JSON.parse(e.stdout ?? "{}") as { connectionPath?: string };
      expect(parsed.connectionPath).toBe(path.join(tmp, ".config", COMPANION_APP_DIR, "bridge.json"));
    }
  });
});

describe("COMPANION_VAULT_CLI_SOURCE real subprocess", () => {
  it("exits 2 with setup-wizard JSON when bridge.json is missing", async () => {
    const tmp = await makeTempDir();
    const script = path.join(tmp, "companion-vault.mjs");
    await fs.writeFile(script, COMPANION_VAULT_CLI_SOURCE, "utf8");
    const missing = path.join(tmp, "nope", "bridge.json");

    const res = await runCli(script, ["status", "--connection", missing, "--no-launch"], { HOME: tmp, XDG_CONFIG_HOME: tmp });
    expect(res.code).toBe(2);
    const parsed = JSON.parse(res.stdout) as { ok: boolean; code: string; setup: string[] };
    expect(parsed.ok).toBe(false);
    expect(parsed.code).toBe("MISSING_BRIDGE");
    expect(parsed.setup.join(" ")).toMatch(/Desktop integrations/i);
  });

  it.each([
    { label: "a JSON-RPC initialize error", options: { initializeResponse: { jsonrpc: "2.0", id: "cv-init", error: { code: -32601 } } }, code: "BAD_RESPONSE", notified: false },
    { label: "an unrelated JSON-RPC response", options: { initializeResponse: { jsonrpc: "2.0", id: "unrelated", result: {} } }, code: "BAD_RESPONSE", notified: false },
    { label: "a rejected initialized notification", options: { notificationStatus: 404 }, code: "HTTP_ERROR", notified: true },
  ])("reports not ready after $label", async ({ options, code, notified }) => {
    const tmp = await makeTempDir();
    const script = path.join(tmp, "companion-vault.mjs");
    const connPath = path.join(tmp, "bridge.json");
    const recorded: RecordedCall[] = [];
    const token = "test-bridge-token";
    const bridge = await startMockMcpBridge(token, recorded, options);
    await fs.writeFile(script, COMPANION_VAULT_CLI_SOURCE, "utf8");
    await fs.writeFile(connPath, JSON.stringify({ url: bridge.url, token }), "utf8");

    const res = await runCli(script, ["status", "--connection", connPath, "--no-launch"], {});

    expect(res.code).toBe(2);
    expect(JSON.parse(res.stdout)).toMatchObject({ ok: false, code });
    expect(recorded.map(({ method }) => method)).toEqual(notified ? ["initialize", "notifications/initialized"] : ["initialize"]);
  });

  it("pings status, lists vaults without exposing bearer tokens, and forwards search/read/memory/research", async () => {
    const tmp = await makeTempDir();
    const secret = "super-secret-bearer-token-987654";
    const recorded: RecordedCall[] = [];
    const bridge = await startMockMcpBridge(secret, recorded);

    const script = path.join(tmp, "companion-vault.mjs");
    await fs.writeFile(script, COMPANION_VAULT_CLI_SOURCE, "utf8");

    const platform = process.platform === "win32" ? "win32" : process.platform === "linux" ? "linux" : "darwin";
    const env = { HOME: tmp, USERPROFILE: tmp, XDG_CONFIG_HOME: tmp, APPDATA: tmp };
    const dataDir = companionDataDir(platform, tmp, env);
    const vaultConnDir = path.join(dataDir, "vaults", "Work-deadbeef");
    await fs.mkdir(vaultConnDir, { recursive: true });
    const connPath = path.join(vaultConnDir, "bridge.json");
    await fs.writeFile(connPath, JSON.stringify({ url: bridge.url, token: secret, vault: "Work", vaultPath: "/vaults/Work" }), "utf8");
    await fs.writeFile(path.join(dataDir, "bridge.json"), JSON.stringify({ url: bridge.url, token: secret, vault: "Default", vaultPath: "/vaults/Default" }), "utf8");

    const status = await runCli(script, ["status", "--vault", "Work", "--no-launch"], env);
    expect(status.code).toBe(0);
    expect(status.stdout).not.toContain(secret);
    expect(status.stderr).not.toContain(secret);
    expect(JSON.parse(status.stdout)).toMatchObject({ ok: true, vault: "Work" });

    const vaults = await runCli(script, ["vaults"], env);
    expect(vaults.code).toBe(0);
    expect(vaults.stdout).not.toContain(secret);
    const list = JSON.parse(vaults.stdout) as { vaults: { name: string }[] };
    expect(list.vaults.map((v) => v.name).sort()).toEqual(["Default", "Work"]);

    const search = await runCli(script, ["search", "rag", "--curation", "inbox", "--tag", "ai", "--limit", "5", "--connection", connPath, "--no-launch"], env);
    expect(search.code).toBe(0);
    expect(JSON.parse(search.stdout)).toEqual({
      called: "vault_search",
      args: { query: "rag", curation_status: "inbox", tag: "ai", limit: 5 },
    });

    bridge.triggerStaleSessionOnce();
    const read = await runCli(script, ["read", "Notes/Alpha.md", "--offset", "10", "--max-chars", "120", "--connection", connPath, "--no-launch"], env);
    expect(read.code).toBe(0);
    expect(JSON.parse(read.stdout)).toEqual({
      called: "note_read",
      args: { path: "Notes/Alpha.md", offset: 10, maxChars: 120 },
    });

    const memory = await runCli(script, ["memory", "--connection", connPath, "--no-launch"], env);
    expect(memory.code).toBe(0);
    expect(memory.stdout).toContain("Prefers TypeScript");

    const research = await runCli(script, ["research", "Alpha", "--connection", connPath, "--no-launch"], env);
    expect(research.code).toBe(0);
    expect(JSON.parse(research.stdout)).toEqual({
      called: "research_project_read",
      args: { project: "Alpha" },
    });
  });

  it("exits 2 on 401 without leaking the bearer token", async () => {
    const tmp = await makeTempDir();
    const secret = "real-token-xyz";
    const badSecret = "wrong-token-abc";
    const bridge = await startMockMcpBridge(secret, []);
    const script = path.join(tmp, "companion-vault.mjs");
    await fs.writeFile(script, COMPANION_VAULT_CLI_SOURCE, "utf8");
    const connPath = path.join(tmp, "bridge.json");
    await fs.writeFile(connPath, JSON.stringify({ url: bridge.url, token: badSecret, vault: "Bad" }), "utf8");

    const res = await runCli(script, ["status", "--connection", connPath, "--no-launch"], { HOME: tmp, XDG_CONFIG_HOME: tmp });
    expect(res.code).toBe(2);
    expect(res.stdout).not.toContain(badSecret);
    expect(res.stderr).not.toContain(badSecret);
    expect(JSON.parse(res.stdout)).toMatchObject({ ok: false, code: "UNAUTHORIZED" });
  });
});

describe("skillTemplate", () => {
  it("covers all 6 global skill hosts and emits a compact progressive-disclosure SKILL.md", () => {
    expect(GLOBAL_SKILL_HOSTS.map((h) => h.id)).toEqual([
      "antigravity",
      "claude",
      "codex",
      "gemini",
      "opencode",
      "agentskills",
    ]);
    const md = buildCompanionVaultSkillMd("/path/to/companion-vault.mjs");
    expect(md).toContain("name: companion-vault");
    expect(md).toContain('node "/path/to/companion-vault.mjs" status --no-launch');
    expect(md).toContain("Desktop integrations");
    expect(md).toContain("--curation inbox");
    const descMatch = /^description:\s*(.+)$/m.exec(md);
    const words = descMatch?.[1]?.trim().split(/\s+/).length ?? 0;
    expect(words).toBeGreaterThanOrEqual(20);
    expect(words).toBeLessThanOrEqual(45);
  });
});

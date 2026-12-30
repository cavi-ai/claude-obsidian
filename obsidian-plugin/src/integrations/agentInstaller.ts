// Resolves a verified obsidian-agent release and plans its installer commands.

import { unzipSync } from "fflate";
import { isRecord } from "../records";
import { companionDataDir } from "./bridgePaths";
import { DesktopIntegrationError, type CommandSpec, type DesktopPlatform } from "./desktop";

/** The `--host` values Companion passes. */
export type InstallerHost = "codex" | "opencode" | "agy";

export interface InstallerInput {
  node: string;
  script: string;
  /** The hash the preview printed; without it the installer only previews. */
  confirm?: string;
}

export interface AgentReleaseRevision {
  tag: string;
  commit: string;
}

export interface AgentRelease extends AgentReleaseRevision {
  /** Contents by path inside the repository. */
  files: Record<string, Uint8Array>;
}

export interface AgentInstallPreview {
  host: InstallerHost;
  release: AgentReleaseRevision;
  destination: string;
  files: string[];
  hash: string;
}

export type ConfirmAgentInstall = (step:
  | { phase: "preview"; release: AgentReleaseRevision }
  | { phase: "apply"; preview: AgentInstallPreview }
) => Promise<boolean>;

export interface AgentInstallInspection {
  /** The installer needs Node.js. */
  node: boolean;
  /** Each host's version; null when its command was not found. */
  hosts: { host: InstallerHost; version: string | null }[];
}

export type ReleaseRequest = (url: string) => Promise<{ status: number; readonly json: unknown; readonly arrayBuffer: ArrayBuffer }>;

const RELEASE_API = "https://api.github.com/repos/cavi-ai/obsidian-agent";
const INSTALLER = "scripts/install.mjs";
const DOWNLOAD = "Download obsidian-agent";

export const NODE_MISSING = "Node.js was not found. The obsidian-agent installer runs with it: install Node.js, then check again.";

export function installerPlan(host: InstallerHost, label: string): (input: InstallerInput) => CommandSpec[] {
  return ({ node, script, confirm }) => [{
    executable: node,
    args: [script, "--host", host, "--scope", "user", ...(confirm ? ["--confirm", confirm] : [])],
    stage: `${confirm ? "Install" : "Preview"} obsidian-agent for ${label}`,
  }];
}

export function parseInstallPreview(stdout: string): Pick<AgentInstallPreview, "destination" | "files" | "hash"> {
  const destination = /^Destination: (.+)$/m.exec(stdout)?.[1]?.trim();
  const hash = /^Preview hash: ([0-9a-f]{64})\s*$/m.exec(stdout)?.[1];
  if (!destination || !hash) throw new DesktopIntegrationError("Preview obsidian-agent", "The obsidian-agent installer did not print a preview.");
  return { destination, hash, files: [...stdout.matchAll(/^COPY (.+)$/gm)].map((match) => match[1]!.trim()) };
}

/** The archive's files without its single root folder. */
function releaseFiles(archive: ArrayBuffer): Record<string, Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  for (const [name, data] of Object.entries(unzipSync(new Uint8Array(archive)))) {
    if (name.endsWith("/")) continue;
    const path = name.slice(name.indexOf("/") + 1);
    if (/[\\:]/.test(path) || path.split("/").some((part) => part === "" || part === "." || part === "..")) {
      throw new DesktopIntegrationError(DOWNLOAD, "The obsidian-agent release holds an unsafe path.");
    }
    files[path] = data;
  }
  if (!files[INSTALLER]) throw new DesktopIntegrationError(DOWNLOAD, "The obsidian-agent release holds no installer.");
  return files;
}

export async function fetchAgentRelease(request: ReleaseRequest): Promise<AgentRelease> {
  const get = async (url: string): ReturnType<ReleaseRequest> => {
    const response = await request(url);
    if (response.status !== 200) throw new DesktopIntegrationError(DOWNLOAD, `GitHub answered ${response.status} for the obsidian-agent release.`);
    return response;
  };
  const latest = (await get(`${RELEASE_API}/releases/latest`)).json;
  const tag = isRecord(latest) && typeof latest.tag_name === "string" ? latest.tag_name : "";
  // The tag names a folder on disk.
  if (!/^\w[\w.-]*$/.test(tag)) throw new DesktopIntegrationError(DOWNLOAD, "GitHub reported no usable release of obsidian-agent.");
  const revision = (await get(`${RELEASE_API}/commits/tags/${tag}`)).json;
  const commit = isRecord(revision) && typeof revision.sha === "string" ? revision.sha : "";
  if (!/^[0-9a-f]{40}$/.test(commit) || !isRecord(revision) || !isRecord(revision.commit)
    || !isRecord(revision.commit.verification) || revision.commit.verification.verified !== true) {
    throw new DesktopIntegrationError(DOWNLOAD, `GitHub could not verify the obsidian-agent ${tag} release commit.`);
  }
  return { tag, commit, files: releaseFiles((await get(`${RELEASE_API}/zipball/${commit}`)).arrayBuffer) };
}

/** Where a release's file is unpacked, in Companion's own data folder. */
export function releaseFilePath(platform: DesktopPlatform, homeDir: string, env: Record<string, string | undefined>, release: AgentReleaseRevision, path = INSTALLER): string {
  return [companionDataDir(platform, homeDir, env), "obsidian-agent", release.tag, release.commit, ...path.split("/")].join(platform === "win32" ? "\\" : "/");
}

import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { sourceInput } from "./releaseLayout";

it("pins lightweight and annotated release tags to the checkout even when the remote changes", async () => {
  const root = await mkdtemp(join(tmpdir(), "companion-tags-"));
  const origin = join(root, "source");
  const checkout = join(root, "checkout");
  const script = resolve("tools/verify-release-tag.mjs");
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fixture@example.org",
    GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fixture@example.org",
  };
  const git = (...args: string[]) => execFileSync("git", args, {
    cwd: origin, encoding: "utf8", env, input: "", stdio: "pipe",
  }).trim();
  const verify = (...args: string[]) => spawnSync(process.execPath, [script, ...args], {
    cwd: checkout, encoding: "utf8",
  });
  try {
    await mkdir(origin);
    git("init", "--quiet");
    const tree = git("mktree");
    const head = git("commit-tree", tree, "-m", "Initial release");
    git("update-ref", "HEAD", head);
    git("update-ref", "refs/tags/obsidian-v1.2.3", head);
    git("tag", "--no-sign", "-a", "obsidian-v1.2.4", "-m", "Annotated release");
    git("clone", "--quiet", origin, checkout);
    for (const version of ["1.2.3", "1.2.4"]) {
      expect(verify(version)).toMatchObject({ status: 0, stdout: "verified\n" });
    }
    expect(verify("1.2.5").stderr).toContain("Missing release tag");
    expect(verify("1.2.5", "--allow-new")).toMatchObject({ status: 0, stdout: "missing\n" });
    expect(verify("1.2.*", "--allow-new").status).toBe(1);
    const other = git("commit-tree", tree, "-p", head, "-m", "Other release");
    git("update-ref", "refs/tags/obsidian-v1.2.3", other);
    git("tag", "--no-sign", "-fa", "obsidian-v1.2.4", other, "-m", "Moved tag");
    for (const version of ["1.2.3", "1.2.4"]) {
      const result = verify(version, "--allow-new");
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`points to ${other}, but this checkout is ${head}`);
    }
    await rm(origin, { recursive: true, force: true });
    expect(verify("1.2.5", "--allow-new").status).toBe(1);
  } finally { await rm(root, { recursive: true, force: true }); }
});

it("checks the remote tag before mirroring and again immediately before artifact publication", async () => {
  const workflow = parse(await readFile(sourceInput(".github/workflows/release-obsidian-plugin.yml"), "utf8"));
  const steps: { name: string; run?: string }[] = workflow.jobs.release.steps;
  const runs = steps.map(step => step.run ?? "");
  for (const input of runs.filter(run => run.includes("verify-release-tag.mjs"))) {
    const syntax = spawnSync("bash", ["-n"], { input, encoding: "utf8" });
    expect(syntax.status, syntax.stderr).toBe(0);
  }
  const state = steps.find(step => step.name === "Resolve release state")!.run!;
  expect(state).toContain('verifyVersion.mjs "$TRIGGER"');
  expect(state).toContain('verify-release-tag.mjs "$TRIGGER"');
  expect(state).toContain('[ "$SKIP" = true ]');
  const pin = runs.findIndex(run => run.includes('git push origin "HEAD:refs/tags/obsidian-v$VERSION"'));
  expect(pin).toBeGreaterThan(runs.indexOf(state));
  expect(runs[pin]).toContain('verify-release-tag.mjs "$VERSION"');
  expect(pin).toBeLessThan(steps.findIndex(step => step.name === "Mirror source into the release repo"));
  const publish = runs.find(run => run.includes("gh release upload"))!;
  const check = publish.indexOf('verify-release-tag.mjs "$VERSION"');
  expect(check).toBeGreaterThan(publish.indexOf("cavi-release.mjs envelope"));
  expect(check).toBeLessThan(publish.indexOf("gh release upload"));
  expect(publish).toContain("--verify-tag");
});

it("exports the complete release package, including locked workspace configuration", async () => {
  const root = await mkdtemp(join(tmpdir(), "companion-package-"));
  const source = join(root, "source"); const output = join(root, "output");
  const files = ["package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "tsconfig.json", "vitest.config.ts", "esbuild.config.mjs", "eslint.config.mjs", "main.js", "manifest.json", "styles.css", "versions.json"];
  try {
    await mkdir(source);
    for (const file of files) await writeFile(join(source, file), `fixture for ${file}\n`);
    const result = spawnSync(process.execPath, ["tools/prepare-release-package.mjs", source, output], { encoding: "utf8" });
    expect(result.status, result.stderr).toBe(0);
    for (const file of files) expect(await readFile(join(output, file), "utf8")).toBe(`fixture for ${file}\n`);
  } finally { await rm(root, { recursive: true, force: true }); }
});

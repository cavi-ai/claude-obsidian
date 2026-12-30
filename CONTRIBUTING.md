# Contributing

Thanks for helping make Companion for Claude better.

## Repository layout

- `obsidian-plugin/` contains the Claude Companion Obsidian plugin.
- `agent-plugin/` is a pinned submodule of the universal
  [`obsidian-agent`](https://github.com/cavi-ai/obsidian-agent) plugin. Companion
  owns its own native workflow adaptations; do not add Companion or MCP metadata
  back to the universal registry.
- `upstream/html-effectiveness/` is a pinned, unmodified submodule used for
  attribution and inspiration. Do not edit it in place.

## Development

Run Obsidian plugin commands from `obsidian-plugin/`:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build
pnpm run audit
```

The plugin targets desktop and mobile. Chat, vault context, artifacts, and
semantic search run on both. CLI chat, the MCP bridge, stdio MCP clients, and
session import require desktop (Electron/Node). For manual testing on desktop, build `main.js` and copy
`main.js`, `manifest.json`, and `styles.css` into a test vault under
`.obsidian/plugins/claude-companion/`.

Native UI tests run in the isolated Linux Docker/Xvfb runner. Its fixture vault
is separate from your normal vault. Use the image-build and container-run commands
in [Obsidian plugin CI](.github/workflows/obsidian-plugin-ci.yml), with the pinned
[test image](obsidian-plugin/e2e/rig/Dockerfile).

### Manual smoke-test checklist (needs a real vault + API key)

- [ ] Settings: API key saves; model dropdown + custom id both take effect.
- [ ] Chat streams; **Stop** aborts mid-stream; **New chat** clears history.
- [ ] Context: `@`-mention a note and toggle context pills (active note /
      selection / links / vault search); the `+ context:` line under your
      message reflects what was sent.
- [ ] "Generate implementation plan from current note" yields a `claude-html`
      artifact that renders inline.
- [ ] **Save artifact** writes a note that re-renders in Reading view;
      **Open ↗** opens it in a new window.
- [ ] Invalid key surfaces a friendly error instead of failing silently.

## Pull requests

- Keep `manifest.json`, `versions.json`, `package.json`, and the git tag version
  in lockstep. Do not bump versions without maintainer direction.
- Keep security-sensitive MCP behavior loopback-only, token-gated, and
  read-only by default.
- Keep generated artifacts sandboxed. Do not add `allow-same-origin` or network
  permissions to artifact iframes.
- Add or update tests for behavior changes, especially MCP bridge, provider,
  parser, and vault-write behavior.
- Do not commit API keys, MCP tokens, vault exports, local Obsidian settings,
  `node_modules/`, or generated release bundles unless a maintainer explicitly
  asks for release artifacts.

## Releases (maintainers)

1. Bump `manifest.json`, `versions.json` (version → `minAppVersion`), and
   `package.json` in lockstep, and add the version to `CHANGELOG.md`. The
   development repository uses `obsidian-v<version>` tags; the community-store
   mirror uses the bare version.
2. Merge to `main`, then dispatch the **Release Obsidian plugin** workflow
   (`.github/workflows/release-obsidian-plugin.yml`) with that version.
3. The workflow verifies the version, runs typecheck, lint and tests unless the plugin CI
   already passed them for that commit, builds, pins the commit under `obsidian-v<version>`, mirrors
   `obsidian-plugin/` source and build
   config to `cavi-ai/companion-for-claude`, and pushes the version tag there.
4. That tag triggers `release.yml` on `cavi-ai/companion-for-claude`, which
   builds from the mirrored source, attaches a build-provenance attestation, and
   publishes the release with `main.js`, `manifest.json`, and `styles.css` — the
   files the community store serves. The release is built and published there,
   not here: GitHub records attestations against the repo whose workflow
   produced them, and Obsidian verifies them against the repo listed in
   `community-plugins.json`.
5. The development repository publishes the versioned documentation artifact
   under `obsidian-v<version>` and dispatches its verified release facts to CAVI Home.

For a retry, rerun the original workflow run at the tagged commit. A workflow
on a newer commit cannot replace that version's artifacts. If the mirror tag
already exists and the development tag is missing, verify the original release
commit before restoring the tag.

## Licensing and attribution

Everything authored in this repository is MIT-licensed. The upstream HTML
gallery remains under its own Apache-2.0 license as a submodule; see `NOTICE`.

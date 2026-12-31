# Changelog

All notable changes to **Companion for Claude** are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.53.2] — 2026-12-31

### Fixed

- Tidy skips completed steps on repeat runs and offers **Reprocess completed steps** to run them again. Metadata changes can still be applied when the note text changes during review, and the updated text remains eligible for lint and link checks.
- Source enrichment skips processed notes and unchanged CSVs. Use **Re-enrich current source** to run enrichment again on a note. When a CSV changes, enrichment refreshes its sidecar and preserves annotations.

## [0.53.1] — 2026-12-30

### Added
- Tidying or organizing a folder, and organizing clippings, opens a duplicate review when copies are found. Checked copies move to the trash. If you select the copy with the unnumbered filename, the kept note takes that name and the review previews the rename.

### Fixed
- The mobile Source Inbox gives its actions room and keeps Activity and Options visible. The Activity drawer fits inside the visible sidebar, keeps Close reachable in short panes, and returns focus to the pane after you dismiss the final record.

## [0.53.0] — 2026-12-30

### Added
- YouTube clips get summaries, chapter counts, and timestamped key moments from embedded transcripts or optional YouTube caption retrieval.
- Desktop chat supports agents that speak version 1 of the Agent Client Protocol (ACP) over standard input and output. The agent command is saved on the device, with presets for Gemini CLI and OpenCode. Permission dialogs show available action details during chat.
- **Claude utility model** setting, and optional **Batch runs** that send **Enrich all** and folder tidying as one lower-priced batch, apply the results when they arrive, and delete the batch at the provider afterwards.
- A declined request shows a notice with the provider's category and explanation, saved with the conversation.
- Two settings, off by default: progress notes between tool calls, and provider web tools, which run the enabled web tools on the provider's servers and render citations as links.
- On desktop, chat with a long-term OAuth token streams, and Stop closes the connection.
- Desktop integrations install `obsidian-agent` into Codex, OpenCode, and Antigravity through that project's installer and show where it is already installed; bridge settings add connection snippets for OpenCode and Gemini CLI.
- Session memory imports Codex and OpenCode sessions of the open vault for the agents selected in settings, including sessions Codex has compressed.
- The semantic index status names the embedding server in use and reports whether it is reachable.

### Changed
- The Claude API, Ollama, custom endpoint, and CLI model pickers list reported models and start without a preselected model. Claude Haiku 5.5 and later models are available once the API lists them. Companion uses Claude API metadata for model limits and request controls, applies a token budget for Haiku 4.5 extended thinking, and offers the effort levels each model accepts.
- **Save & test connection** pings the selected model.
- Session cost comes from a price catalog that can be changed or turned off in settings; a model it does not list shows tokens without a cost.
- The context gauge estimates from the characters per token in each model's reported usage.
- The MCP bridge and the stdio connector serve MCP revision `2026-07-28` only, with no handshake or session. A client on another revision gets an error naming the supported one.
- The OpenCode backend targets OpenCode 2 and blocks plugins that are not built in.
- Connecting a CLI names a flag it lacks instead of reporting that it is signed out.
- Keyword vault search keeps a word index and reads only the notes it returns; semantic index vectors are 32-bit floats.
- Development and CI require Node 26.
- CI caps jobs at 15 minutes and runs one critical end-to-end suite plus 12 regression shards. Runs routed as documentation-only use the Documentation validation job. Releases verify their tags and reuse CI results for the tagged commit when available.
- Updated `defuddle`, the HTML parser dependencies, `@cavi-ai/mcp-eval`, development tooling, and the `agent-plugin` pin to `bf29984`.

### Removed
- Companion reads only its current data formats: settings saved in another layout and research documents in the draft format are not converted, a semantic index in another format is rebuilt, and the **Clean up format** action and the research MCP tool aliases are gone.
- The Companion Local iPhone app under `native-ios/` and the plugin's import of its results.
- The curated Claude model list, the built-in price table, and the default Ollama model ids.
- The command line for OpenCode versions before 2, and the `claude-session` key on session notes, which are matched by `session_id`.
- Desktop setup no longer edits the `mcp-remote` entry in the Claude Desktop config.

### Fixed
- Model-list requests, price lookups, and HTTP provider connection requests time out after 20 seconds. ACP connection checks give the agent 30 seconds to respond.
- Semantic search on a custom endpoint sends nothing until an embedding model is chosen.
- Model pickers list each model once per provider, follow the active host and credential, and keep a saved selection.
- An HTTP error from the Claude API is shown once and the request is not sent again; an agent turn sends its thinking back unchanged between tool calls.
- Research questions are validated before saving and show one title in Live Preview and Reading view.
- Research keeps notes, quotations, interpretations, and edited triage boards intact, deduplicates imports, and asks for a fresh evidence review after a web capture is recovered.
- Clips keep their authors, and enrichment that finishes after a clip's URL was edited is discarded.
- Mobile chat stays within the viewport width.

### Security
- The Claude Desktop extension proxy rejects malformed requests before serving discovery or accepting subscriptions.
- Updated `minimatch` to a patched release.

## [0.52.0] — 2026-12-20

### Added
- Antigravity (`agy`) CLI backend with model discovery, MCP bridge configuration snippets, and a 3-step guided provider setup wizard.
- Cross-project `companion-vault` Node CLI and compact global `SKILL.md` installable from Desktop Integrations for on-demand vault recall without global MCP schema overhead.
- `curation_status` (`inbox`, `promoted`, `rejected`) filtering on `vault_search` and `companion-vault`.
- Scoped MCP tool profiles (`read-lite`, `research`, `full`), pagination (`limit`/`cursor`) on `list_titles` and `frontmatter_query`, and `offset`/`maxChars` slicing on `note_read`.
- SecretStorage-backed bearer token authentication for external HTTP MCP servers.
- Shared Reddit post capture on iOS.
- Read-only `mcpeval` probe manifest (`obsidian-plugin/mcp-eval.manifest.json`) and verification harness (`pnpm run mcp:eval`).
- Automated `obsidian-agent` submodule sync workflow, updated `agent-plugin` pin to `b90b13a`, and release gating against the pinned agent registry.

### Changed
- Extracted `CliChatFeature` and vault/workspace event wiring out of `main.ts`, and turn execution orchestration out of `ChatView.run`.
- Unified lexical URL and endpoint safety policy in `src/net/urlPolicy.ts` and shared cross-platform bridge paths in `src/integrations/bridgePaths.ts`.
- Cached per-note base64-encoded chunk vectors in `SemanticStore` to speed up incremental index saves.
- Compacted embedded plugin assets.
- Updated `defuddle` and development/CI tooling dependencies.

### Fixed
- Fixed Linux XDG paths for `bridge.json` / desktop extension assets and `xdg-open` auto-launch.
- Hardened `ExternalMcpManager` transport cleanup, quoted CLI argument parsing, and per-server test generation counters.
- Terminated active `DeviceChatClient` Web Workers on plugin unload, returned HTTP 202 for all-notification JSON-RPC batches, and hydrated `_mcpServersSnapshot` on load.
- Enriched URL-only shares from the source page, fixed capture retries, and deduplicated overlapping notes in `gatherContext` with clamped selection budgets.
- Tracked all `NoteFlows` modals on disposal, protected Tidy frontmatter keys, released stale chat turns, and prevented dropdown listener leaks.
- Prevented silent metered Anthropic fallback when an explicitly selected desktop CLI is signed out, flushed trailing NDJSON on exit, and ignored stale child exits.
- Isolated MCP tokens and renewed sessions cleanly; fixed MCP framing and Inbox counts.

### Security
- Blocked loopback, private, link-local, and metadata URLs in web capture, `web_fetch`, and source imports before calling `requestUrl`.
- Moved Claude CLI `--mcp-config` bearer tokens from argv to a `0o600` temp file removed on session release.
- Hardened `withCsp` HTML5 tag scanning, comment skipping, and WHATWG ASCII whitespace/prolog handling in rendered artifacts.
- Hardened MCP stdio transport error/buffer bounds and capped HTTP sessions with a 413 guard and safe drain handling.
- Updated `cross-spawn` and `css-what` past security advisories.

## [0.51.0] — 2026-11-16

### Added
- Claude model pickers list the models the Models API reports for a direct API credential, after the built-in choices.

### Fixed
- Desktop agent installs apply to the open vault only.

### Security
- The MCP bridge answers browser requests only from loopback origins; any other `Origin` gets 403 before the token check.

## [0.50.2] — 2026-11-09

### Added
- Tidy, organize, and Inbox link review can apply proposed changes without the review step.

### Changed
- Development and CI require Node 22.

### Fixed
- Tidy skips steps already finished on unchanged notes, and Enrich note as source skips enriched notes.
- Source enrichment and Tidy keep summaries within 200 characters, ask again for a blank summary, and keep a note's own summary.
- Source enrichment and Tidy skip empty notes and zero-byte files.

## [0.50.1] — 2026-11-08

### Fixed
- Model selectors share backend choices and discovered models; the selected CLI is checked before first-send fallback.
- Chat controls fit narrow panes, retain mobile touch targets, and clear Obsidian’s status bar.
- Session and activity panels stay within the chat pane, and feedback provides an explicit dismiss action.
- Dismissing the last activity returns keyboard focus to a control in the same pane.
- Connection results, MCP snippets, and the system prompt editor use the available settings width.

## [0.50.0] — 2026-11-05

### Changed
- Connect directly from chat with an API key or an existing command-line sign-in, without a setup wizard. Enter submits the key.
- Settings expose controls in one level of categories, with search and back navigation.

### Fixed
- Manual source enrichment works when automatic enrichment is disabled, and CSV sidecars preserve existing notes and annotations.
- Tidy proposes bounded prose corrections, protects metadata and code, reports incomplete work, and supports stopping a running request.
- Connection checks reject gateway or OAuth token changes made while verification is running.

### Security
- Remove pathological backtracking from Tidy's quote parsing and update vulnerable dependencies.

## [0.49.5] — 2026-11-03

### Fixed
- Reddit share links served as challenge pages resolve to their post feeds, and unreadable clips stay unchanged for retry.
- Empty clips use the `url` property when their `source` property is blank.
- Source recovery stops without changing the note if its source URL changes during enrichment.
- Video classification checks the source URL's host and path instead of matching YouTube text inside unrelated URLs.

## [0.49.4] — 2026-10-27

### Fixed
- Web Clipper setup provides separate template and property-type JSON files with their matching import destinations.
- Reopening semantic search settings preserves the last rebuild result while index statistics load.

### Security
- Update dependencies to address security advisories.

## [0.49.3] — 2026-10-25

### Fixed
- Source enrichment repairs unambiguous YAML formatting errors and preserves article text when a leading separator was mistaken for a properties block.
- Web Clipper setup saves actual JSON files to the device, explains JSON text import, and selects the video template on matching YouTube pages.
- Template verification checks the exported template identity, and template changes correctly prompt a new import.
- Manual and Inbox enrichment of the same note share one operation.

## [0.49.2] — 2026-10-23

### Fixed
- A Reddit post saved by Web Clipper as a blank note is filled in: Companion reads a clip that arrives empty from its source page while enriching it, and reads a Reddit post, share links included, with its comments from Reddit's own feed.
- Pages captured from a URL, attached to chat, or read by the web fetch tool arrive as markdown instead of HTML.

## [0.49.1] — 2026-10-23

### Fixed
- Settings no longer use a `:has()` selector to lay out dropdown rows, which made Obsidian re-check styles across the whole app on every change; the community store scan no longer warns about it.
- The Advanced settings sidebar spacing no longer uses `column-gap`, which the store scan reported as partially supported.

## [0.49.0] — 2026-10-21

### Added
- Desktop integrations connects the Codex and Antigravity command-line agents to the vault in one click each, with no token written to their configuration; calling a vault tool opens Obsidian when it is closed.

### Fixed
- Links and screenshots in the published guides open from the release page and the website.

## [0.48.1] — 2026-10-21

### Added
- Research Desk shows each passage's source and review status, expands secondary passages in place, and opens sources in their own tabs on desktop; Canvas tool results have an Open Canvas button.
- The settings home links to the GitHub repository and its issues.

### Fixed
- The Claude Desktop extension stays connected while Obsidian is closed, opens the vault when a vault tool is called, and follows a changed port or token without reinstalling.
- A living view checked while another rebuild is running is rebuilt once, not twice.

## [0.48.0] — 2026-10-20

### Added
- Connect Claude Desktop installs the vault as a Claude Desktop extension that finds Companion's vault bridge on its own, with no token to paste, and removes the vault entry earlier versions wrote to Claude Desktop's config.

### Changed
- Settings have a search box across every setting, a category list, task shortcuts and a Get started button, and fit narrow panes and light themes.
- PDF text extraction uses the pdf.js built into Obsidian, which makes the plugin about 1 MB smaller.

## [0.47.0] — 2026-10-20

### Added
- Living views for source notes: an article gets an argument map with quoted evidence marked, a dataset with a CSV gets an explorer, and a video gets a chapter map with key moments, a searchable transcript, and links that open the video at each chapter. A view rebuilds when its source has changed.
- Video notes get their chapters, key moments, and transcript summary filled in; the transcript comes from the note or, when it has none, from YouTube.

### Fixed
- Chat citations stay linked to their notes after renames and moves, flag an ambiguous short name instead of opening an unrelated note, and stay marked unavailable after a source is deleted.
- Saved, copied, and inserted replies keep their citation links, and unavailable citations export as plain text.
- Insert puts a reply into the open note even while the chat has focus, keeps its headings and lists apart from the surrounding text, switches the note out of Reading view first, and focuses it so Undo works right away.
- Regenerate appears only on the latest answer, including in reopened chats.

## [0.46.0] — 2026-10-19

### Added
- Chat replies cite vault notes by section, and a Cited notes footer checks each citation against the vault and opens the note at the cited heading.
- Build Runner lists saved builds with their status and opens from the command palette without starting a new build.

### Fixed
- Chat drafts survive reopening a tab, reloading the plugin, switching chats during a save, and requests sent from Research Desk; Research Desk keeps one draft per project.
- Pasted chat images are saved as vault attachments, and attached files follow renames and keep the question when a file can't be read.
- Session rename has Save and Cancel, and saved replies use the local date and keep their own turn's context.
- Claim review and new claims show each passage's source, location, and trust warnings, and open evidence review from a passage.
- Passages need a location before they are kept, stay with their source when switching sources, and unlocated passages are guided to review.
- Research drafting shows progress and Cancel, labels fallback text, explains rejected revisions, and keeps question edits made while a draft generates.
- Research Desk reports note imports and the real reason an instruction can't be sent, and offers Retry when a new project's first source fails to save.
- Each build keeps its own spec and tracker, which follow renames and use local dates; build tasks skip frontmatter and fenced examples.
- A failed Claude Code result stops the build queue with Retry task, and a failed tracker update can be retried without rerunning tasks.
- Publishing follows note renames, publishes distinct artifacts independently, and reports clipboard failures.
- Tidy, frontmatter suggestions, and safe fixes keep metadata changed during review, report failed steps and write failures, and reject stale proposals.
- Tidy options, clipping moves, and review checkboxes have accessible names, and clicking their text toggles the choice.
- Inbox waits for open edits before enriching, clears failures that a retry resolved, and keeps batch status after reopening.
- Semantic tag suggestions never target a tag on most notes or a tag with an empty path segment.

## [0.45.2] — 2026-10-17

### Fixed
- Tag merge, link weave, and type weave review rows fit phone width, with the toggle and actions on one line.
- The tag merge review lists only spellings of one tag and pairs the model judged the same; related tags are never offered as merges.
- Check with model gets a verdict for every tag pair and note from Claude, and names any pairs the model leaves unanswered.
- Chat drafts stay with their conversation when switching chats, when a send is refused, and when reusing a past question.
- Use again restores a skill's slash command with its arguments after a conversation is reopened.
- New chat clears pending images and PDFs.
- A failed or stopped regeneration keeps the previous answer and its sources.
- Desktop background replies open from a reply button instead of a notice over the chat history.
- Implement and Build appear only on replies with a Build tasks checklist.
- Source enrichment explains invalid note properties and leaves the note unchanged.
- Reply actions stay readable, open saved reply notes, and keep message context after reload.

## [0.45.1] — 2026-10-14

### Added
- Index rebuild progress shows chunks embedded, notes processed, elapsed time, and approximate time remaining. Reopening settings reconnects to the active rebuild.

### Fixed
- Mobile built-in embeddings use WASM to reduce memory pressure during indexing.
- Mobile index capacity includes vectors, note text, and metadata; oversized rebuilds retain the saved index.
- Repeated rebuild requests share the active run.
- Local-model documentation directs users to inference inside Obsidian instead of the separate native app.

## [0.45.0] — 2026-10-13

### Added
- Codex and OpenCode model pickers list the models each CLI reports, with search, refresh, and default or custom entries; the header and composer selections stay in sync.
- OpenCode connection status comes from its auth command.

### Fixed
- Switching the embedding engine from quick options offers to rebuild the index, as the settings page does.

## [0.44.3] — 2026-10-10

### Fixed
- On mobile, Rebuild index works when a larger semantic index syncs in from desktop; the phone keeps its own index file.
- On mobile, Source Inbox rows keep their colors and fit the sidebar.
- On mobile, the chat stays on the latest message, including when the keyboard opens, and stops following when you scroll up.
- On mobile, the chat composer stays above the keyboard while it opens instead of dropping under it.

## [0.44.2] — 2026-10-10

### Fixed
- On iPhone, the chat composer stays above the keyboard while you type instead of jumping to the top of the screen.

## [0.44.1] — 2026-10-09

### Fixed
- On mobile, the chat composer is one card: the input row with Send, then the context chip and a labelled Ask / Plan / Act switch.

## [0.44.0] — 2026-10-08

### Added
- Edit with Claude at cursor: a prompt in the editor rewrites the selection or writes at the cursor, reviewed in the inline diff.

### Changed
- On mobile, the chat composer is one card with context, Ask / Plan / Act, and Send.

### Fixed
- Mod+Enter and Escape accept and reject a pending inline review, including agent edits.

## [0.43.0] — 2026-10-07

### Changed
- Keyword vault search (chat vault context and `vault_search`) ranks notes
  with BM25 over the body, boosts title and tag matches, and ignores English
  stopwords.
- Seed ontology covers every note type the plugin writes (`chat-summary`,
  `chat-project`, `triage`, `order-run`, `optimize-run`), and the research
  schemas use the keys research notes carry. An unedited version 1 research
  schema note is upgraded in place.
- `memory_record` is a write tool: it is listed only when MCP writes are
  allowed, and Plan Mode, propose-only standing orders, and write
  confirmation apply to it.
- The semantic index stores each vector as base64 float32 (2,048 instead of
  7,969 bytes per 384-dimension vector). Version 1 indexes load and are
  rewritten on the next save; notes whose chunks changed are re-embedded once.
- Unlinked-mention scanning runs in one pass over a name index (10.4 ms to
  0.52 ms per note with 5,000 candidate names).
- The MCP bridge and MCP client report the plugin version.

### Fixed
- Model replies wrapped in prose parse in triage, the type and tag
  classifiers, and discovery rerank.
- Frontmatter and fenced code are read by one parser. Link suggestions no
  longer link text inside fenced code in lists and callouts; publish,
  semantic chunks, and source import keep the body after an empty frontmatter
  block; `note_patch` keeps CRLF frontmatter; semantic chunks do not split on
  `#` lines inside fenced code.
- `$` sequences in research locators, interpretations, limitations, and
  citation keys are written literally.
- A pending semantic-index save after deletes or renames is written on unload.
- Source enrichment state is read from frontmatter only.
- Link suggestions find mentions after a character whose lowercase is longer
  (`İ`).

## [0.42.1] — 2026-10-07

### Fixed
- The embedding worker replaces `fetch` on its own worker scope instead of
  `globalThis`, and the orphan-link scan pauses with `window.setTimeout`.

## [0.42.0] — 2026-10-07

### Added
- **Type untyped notes.** "Optimize brain: type untyped notes" (command, or
  Type untyped notes in the System page's Untyped notes section) proposes an
  ontology `type` for notes without one, from typed notes in the same folder
  or a tag naming a type. Check with model sends the rest to the tag
  classifier model: each note's title, folder, tags, headings, and first 200
  characters with secrets removed, plus type names and property keys; it runs
  only on that click. Rows start checked only when the type raises no
  conformance issue. Apply writes only `type`, plus a run note under
  `Claude/Optimize/`.
- **Type-aware search and chat context.** The `vault_search` `type` filter also
  matches declared subtypes (`source` matches `article`). Chat context labels
  notes with their type and adds up to 3 notes reached through the typed
  relations of the top search matches, within the chat's folder scope and
  context budget.
- **On-device chat.** Chat backend On-device GPU runs text chat inside
  Obsidian with a downloaded model (SmolLM2 360M or Qwen3 0.6B) on WebGPU. The
  model downloads on an explicit click and is cached on the device; agent
  tools are unavailable.

### Changed
- A slash command runs only on Run or Enter; clicking a row selects it.
- Long-running progress shows in the activity surface instead of sticky
  notices.
- Chat loads the ontology only when linked notes or vault search is on.

### Fixed
- The slash and @ menus stay open when focus returns to the composer, so
  Enter runs the typed command instead of sending it.
- Overlapping ontology loads settle on the newest schema.

## [0.41.1] — 2026-10-06

### Changed
- **Mobile semantic search starts lighter.** On mobile, embedding inference
  waits for an explicit model download or index rebuild instead of running at
  startup. Index size, retained chunks, and PDF extraction are bounded.
- **Pinned embedding models.** Built-in model downloads are pinned to
  publisher revisions, and inputs are capped at 512 tokens. Mobile recommends
  Arctic XS; listed download sizes are about 24, 35, and 140 MB. An index built
  with an earlier model asks for a download and rebuild; keyword search keeps
  working meanwhile.
- Desktop-only CLI backends and their controls are hidden on mobile; synced
  desktop preferences are left unchanged.
- Production dependency override: sharp 0.35.5.

### Fixed
- Artifacts embedded in a note show their toolbar in the Companion palette;
  in dark themes the bar was transparent and its buttons unreadable.

## [0.41.0] — 2026-10-05

### Added
- **Optimize brain: tag merges.** "Optimize brain: review tag merges" (command,
  or Review tag merges in the System page's Tags section) scans the vault's
  tags for near-duplicates by separator, plural, word order, nested leaf,
  typo, and semantic-index neighbours. Each proposed merge can be checked,
  swapped, or dismissed; dismissals persist. Apply rewrites frontmatter tag
  lists and inline tags, changes only merged entries, and writes a run note
  under `Claude/Optimize/`.
- **Model check for tag merges.** Check with model sends uncertain merges to
  a classifier model; merges it confirms start checked. Settings: Tag
  classifier backend (same as utility tasks, Ollama, or an OpenAI-compatible
  endpoint) and Tag classifier model. A request carries tag names and up to
  three note titles per tag. With a local classifier the check also runs
  after source enrichment, at most once a day, and shows one notice when it
  proposes merges.
- **Session dropdown.** History opens a dropdown with search and keyboard
  navigation. Each chat's menu has Rename, Fork, Fork from summary, Distill,
  Archive, and Delete. Archived chats sit behind Show archived and are kept
  out of history pruning. Distill writes one `type: chat-summary` note; Save
  chat to vault and `/save` become Distill this chat.
- **Optimize brain: orphan notes.** "Optimize brain: connect orphan notes"
  (command, or Connect orphan notes in the System page's new Orphan notes
  section) finds notes with no links in or out and proposes links: another
  note's unlinked mention of the orphan, the orphan's unlinked mention of
  another note, and up to three semantic-index neighbours as `related`
  frontmatter. Each proposal can be checked or dismissed; dismissals persist.
  Apply edits only checked rows, skips notes changed since the scan, and
  writes a run note under `Claude/Optimize/`. No model or network call.

### Changed
- **New tags reuse vault tags.** The tagger, `/frontmatter`, Tidy, chat
  auto-tag, source enrichment, and the MCP `note_create`, `update_frontmatter`,
  and `note_patch` tools map a tag new to the vault onto an existing separator
  or plural variant (`llms` → `llm`). Existing tags are never remapped.
  Review modals mark tags new to the vault `(new)`.

### Fixed
- The ontology health check skips plugin-generated triage boards, standing
  order run notes, and Optimize brain run notes.

## [0.40.0] — 2026-10-02

### Added
- **Publish to GitHub Gist.** Publish a note from its file menu or the command
  palette, or an artifact from its toolbar, as a secret gist and copy the
  link. Notes upload without frontmatter, `%%comments%%`, or vault embeds and
  images; republishing updates the same gist; Unpublish deletes it. Artifact
  links open through gist.githack.com. A Publishing settings page holds the
  GitHub token (Gists: read and write) and lists everything published.

## [0.39.0] — 2026-10-02

### Added
- **Agents can record memory.** A `memory_record` tool on the agent bridge and
  in chat adds a fact to "What Claude Knows" under "Recorded by agents", with
  the date and the agent that recorded it. Facts are scrubbed of secrets,
  limited to 500 characters, and folded into the note's sections at the next
  consolidation. Setting: Agents can record memory (on by default).

### Fixed
- Edits to tables, callouts, code blocks, math blocks, HTML blocks, and
  embeds open in the diff review in Live Preview instead of an inline review
  the rendered block hides. Source mode keeps inline review.
- The chat header controls no longer use `display: contents`.

## [0.38.0] — 2026-10-02

### Changed
- The plugin bundle is 1.04 MB smaller (3.67 MB → 2.64 MB): the embedding and
  PDF worker bundles ship compressed and unpack on first use.

### Fixed
- Research Desk counts use the singular for one source, passage, claim, or
  section.

## [0.37.0] — 2026-10-02

### Added
- **Standing orders.** A prompt template with a `schedule` (`daily 08:00`,
  `weekly mon 08:00`) or `on_note` (`folder`, `tag`) trigger runs while
  Obsidian is open and writes a run note under `Claude/Orders/`. Edits it
  proposes wait under Proposed edits in the Inbox. New orders start disabled;
  commands New standing order and Run standing order now…; Standing orders
  setting on the Agent page.
- **One Research Desk view** replaces the Research Desk and Research Workbench:
  project header, Fix first, Ask Claude with up to three next steps, Argument,
  Document, Add sources.
- A saved chat edit proposal can be discarded.

### Changed
- Research documents keep section provenance in one `claude-provenance` block
  shown as References; Clean up format converts older documents.
- Claim cards show one status each and expand to their passages.
- The cloud dispatch checklist no longer lists the beta header step.

### Removed
- The Research Workbench view, the `open-research-workbench` command, and
  `/workbench`; saved Workbench leaves open the Research Desk.

### Fixed
- Edits to a note's frontmatter open in the diff review instead of an inline
  review hidden by the Properties view.
- Drafted sections with an echoed heading or top-level headings are normalized
  before validation; CRLF research documents parse.

## [0.36.0] — 2026-10-02

### Added
- **Research Desk steps run in place.** Every Desk button opens its step: add
  a source, pull passages, check passages, write or check a claim, build the
  outline, continue the draft, run the audit. Claude drafts claim fields,
  passage readings, and project questions without overwriting typed text.
- **Pull passages from a source.** Proposes exact quotes from text and PDF
  sources, with the page or section they come from.
- **Claude Sonnet 5.5** replaces Claude Sonnet 5 in the model picker; a saved
  Sonnet 5 selection moves to Sonnet 5.5.

### Changed
- **Research actions work on Claude Code, Codex, and OpenCode**, along with
  inline rewrite, Find themes, and Tidy.
- **One "Research model" setting** replaces the intelligence narrator and
  discovery reranker settings.
- **Leaner settings.** Explanations moved into page descriptions; cloud
  settings share one "Cloud (experimental)" page and storage and tags share
  "Files & tags"; discovery limits, inline artifact height, and the routine
  header are fixed.
- The thinking indicator breathes at half its previous speed.

### Fixed
- Frontmatter edits to a research note's review state or locator are saved
  through the research store instead of failing.

## [0.35.0] — 2026-10-01

### Added
- **System status page.** "Open system status" (also in Quick Options) shows
  what needs attention in one place: chat connection, background work with
  its recovery actions, the semantic index, the MCP bridge, Web Clipper, and
  vault checks for ontology conformance, broken links, research findings, and
  clips waiting to be enriched. Checks run locally when the page opens or on
  Refresh.
- **Review safe ontology fixes.** The System page lists frontmatter fixes the
  ontology can apply safely and writes only the ones you accept.

### Changed
- Development dependency overrides: fast-uri 3.1.8, moment 2.31.0.

## [0.34.0] — 2026-10-01

### Added
- **Find research themes from the Inbox.** A Research themes section groups
  enriched clips, in the inbox or already organized, into themes and stays
  available after Organize empties the inbox.
- **New chat context defaults.** Settings → Behavior sets which context each
  new chat starts with: active note, selection, linked notes, vault search.
- **`/workbench`** opens the Research Workbench; `/research` opens the Research
  Desk.

### Changed
- **Context choices stay in their chat.** @mentions, `/ask-vault`, and the
  context menu change only the current chat tab; workflow, plan, and artifact
  commands no longer change your defaults.
- **Note cleanup is named "Tidy with Claude".** "Enrich" now means source
  enrichment only; theme commands are named "Find research themes".

### Fixed
- **Finding themes continues past a clip that fails to enrich.** Failed clips
  are skipped and counted; a declined send still stops before anything reaches
  the model.

## [0.33.0] — 2026-09-28

### Added
- **Capped agent turns offer Continue.** A turn stopped by the tool-iteration
  limit saves a handoff of the work already done and resumes in one click — or
  automatically with the new auto-continue setting.
- **Research sources enrich on import.** Sources imported from chat or
  discovery get the same summary, key claims, topics, and tags as clipped
  sources, so they index for search immediately.
- **Triage works beyond the inbox.** The Research Desk and the command palette
  can triage the clippings inbox, the organized library, or any other folder.
- **Chat quick actions follow your research.** The empty state offers the
  active project's next steps as one-click actions, plus a research starter.

### Changed
- The tool-iteration limit per turn now goes up to 50.
- Dependency updates: defuddle 0.19.4, @huggingface/transformers 4.3.0.

## [0.32.3] — 2026-09-27

### Fixed
- **Built-in semantic indexing uses bounded batches.** Large vaults no longer
  pass the entire pending workload to the embedding worker at once.
- **Index controls show immediate feedback.** Download and rebuild actions show
  a visible active state and report progress or failure in settings.

## [0.32.2] — 2026-09-26

### Fixed
- **Chat work stays visible and stoppable.** Progress remains visible through
  streaming and tool calls; Stop cancels the active turn, including agent work.
- **Interrupted turns are easier to recover.** Previous prompts can be copied
  or regenerated, and pending edit reviews can be reopened after a turn ends.
- **Chat menus align and stay concise.** Slash commands are left-aligned and
  overlapping entries are consolidated; the header is centered and the Claude
  model list is curated.

## [0.32.1] — 2026-09-26

### Fixed
- **A half-typed API key survives the setup card refreshing.** Detecting a
  signed-in Claude Code, Codex, or OpenCode no longer clears the key field.
- **Web Clipper setup stops asking once it works.** The Inbox hides "Set up
  Web Clipper" when a template is verified, the setup dialog shows
  "Verified", and a stamped clip verifies its template even when the template
  was imported without the setup dialog.
- **Chat text is selectable.** Message bodies, tool results, and thinking
  blocks accept mouse selection and copy.
- **Codex and OpenCode are found when Obsidian starts from the Dock.** The
  backend lookup searches the login shell's PATH and common install folders,
  not only the app's minimal PATH.
- **Codex sign-in is detected.** `codex login status` reports on stderr; the
  status row no longer says "not signed in" for a signed-in Codex.
- **Codex vault tool calls show as tool chips** in the chat.
- **The setup wizard opens once.** Saving a credential while startup was still
  probing Claude Code could open a second wizard on top of the first.
- **Semantic index catches up on startup.** Notes added, changed, or deleted
  while Obsidian was closed are indexed at startup, skipping notes whose
  modified time is unchanged; the model is never downloaded by this pass.
- **Moved notes get indexed.** A note moved before it was indexed (such as a
  clip Organize files into a folder) is indexed at its new path.
- **Notes queued while the embedding model loads are kept** and indexed once
  it is ready.

## [0.32.0] — 2026-09-23

### Added
- **Chat projects.** Scope a conversation to a `chat-project` note or a
  Research Desk project via "@" or the "Chat: choose project" command.
- **New chat tab.** Open several chat leaves side by side, each with its own
  conversation.
- **First-run setup wizard.** A single 3-step modal (Connect, Vault tools,
  Index) replaces the chat setup card plus three separate one-shot modals;
  the "Open setup wizard" command reopens it for whatever is still pending.
- **Settings diet.** Every settings item is tagged basic or advanced; a "Show
  advanced settings" toggle hides advanced items and pages with no basic
  items by default.
- **Chat on Codex or OpenCode, on your subscription (desktop).** The Chat
  backend dropdown gains "Codex" and "OpenCode" alongside Claude Code, each
  with its own status row, model field, and setup-card sign-in button.
  Conversations resume across turns, vault tools reach both CLIs, and every
  vault write asks for confirmation.

### Changed
- Internal restructure: `ChatView`'s header row, composer (input, @/slash
  menus, context manager), and transcript moved into dedicated
  `HeaderControls`/`Composer`/`Transcript` collaborators. No user-facing change.
- **"@" picker adds bases, research claims, and recent notes.** The chat
  composer's "@" menu now also offers `.base` files, a recently opened note
  (max 5), and your active research projects' claims; a new "#" trigger lists
  claims only.
- **Chunked folder inference.** Organize batches candidates (16 per call) so a
  large inbox no longer overruns the reply token budget in one shot; the
  review modal groups proposed moves under a heading per destination folder.
- **A chat turn keeps running after you close or switch away from its pane.**
  Closing the chat view (or switching conversations) no longer aborts an
  in-flight turn — it keeps streaming and persists on completion. Reopening
  the same conversation replays what you missed, then streams live. A turn
  that finishes with no chat view open shows a Notice and a status-bar item
  (toggle: "Notify when a turn finishes in the background").

### Fixed
- **Organize no longer flattens an already-organized inbox into misc.** Clips
  filed into `Clippings/<topic>/` subfolders keep that folder instead of being
  reclassified from scratch, and a truncated or unparseable model reply no
  longer defaults every clip to misc — unresolved clips keep their current
  folder or are left out of the plan, never silently moved to misc.
- **The setup wizard no longer opens over chat before a credential exists.**
  Layout-ready now awaits the Claude Code probe before planning the wizard's
  steps, instead of reading credentials while the probe is still in flight;
  and the wizard's auto-open plan is empty while no credential is set, so the
  chat setup card stays the only step 1 — the wizard's remaining steps open
  once a credential is saved, and the "Open setup wizard" command still opens
  on Connect when asked for directly.
- **Settings diet keeps configured pages visible.** A page with zero basic
  items no longer disappears behind "Show advanced settings" when it
  configures the vault's actual setup — Local models when chat or utility
  routes to a local backend, the MCP bridge/client when enabled, cloud
  dispatch/replies, session memory, and scholarly discovery all stay visible
  with the toggle off.

## [0.31.0] — 2026-09-23

### Added
- **Claude Opus 5.5 and Claude Fable 5.1.** Both appear in the model picker.
  Their thinking is always on, so the effort control stays available and
  Companion never asks to turn thinking off.
- **Connect Companion's vault tools to Claude Code.** Desktop integrations
  registers the `obsidian-vault` MCP bridge with Claude Code when the bridge is
  on, including when obsidian-agent is already installed.
- **Organize from the Inbox.** Enriched clips still in the inbox list under
  "Enriched" with an "Organize into folders" action.

### Changed
- **Calmer desktop chat panel.** The header has four icon buttons, the model
  name is a chip that opens the model picker and shows bridge status, and
  message actions appear on hover.

### Fixed
- **Clippings that mention credentials now enrich.** Secret-shaped text in a
  clip's summary is masked instead of failing the whole enrichment, and phrases
  like "password: required" are no longer treated as secrets.
- **Organize reuses existing folders.** Proposed folders match existing ones by
  name segment by segment, never nest the organized folder inside itself, and a
  failed move is reported while the rest still move.
- **Link suggestions skip URLs and tags**, and notes that share a name are
  linked by path.
- **Usage cost for Claude Sonnet 5** uses current pricing.

## [0.30.1] — 2026-09-22

### Fixed
- **Similar notes follows its note.** Renaming the note the view ranks against
  keeps the ranking; deleting it resets the view to "Open a note".
- **Project filters read heading and alias links.** A `project` value like
  `[[Research/Alpha/Project#Scope]]` matches the Alpha project.

## [0.30.0] — 2026-09-22

### Added
- **Filtered vault search for agents.** `vault_search` accepts `type`,
  `project`, and `tag` filters, applied before keyword and semantic ranking.
  Each hit shows its type, project, review state, and source fields.
- **`related_notes` tool.** Agents can list the notes most similar to a given
  note from the local semantic index. It never starts a model download.
- **Substrate MCP resources.** The bridge serves the vault ontology
  (`obsidian://ontology`), the "What Claude Knows" memory note
  (`obsidian://memory`), and research project snapshots
  (`obsidian://research/{project}`).
- **Similar notes Bases view.** A "Similar notes" view ranks a base's notes by
  semantic similarity to the note you last opened. `base_create` can add it.

### Changed
- **Previously silent failures log at debug level** in the developer console.

## [0.29.1] — 2026-09-18

### Added
- **Local model turns show token usage.** The usage bar reports running
  session token totals for Ollama turns, read from Ollama's own counts. No cost
  is shown.

### Changed
- **Semantic search does less work per query.** Scoring keeps the best chunk per
  note in a single pass; results are unchanged.
- **The context gauge is cheaper to update while typing.**

### Fixed
- **Agents can't overwrite Companion-managed frontmatter.** `update_frontmatter`,
  `note_patch`, and whole-note `note_update` reject changes to research
  identity, review state, fingerprints, enrichment state, and memory session
  keys.
- **A hung MCP server no longer stalls a chat turn.** Stdio and HTTP requests
  time out after 60 seconds, late HTTP replies are discarded, and closing a
  connection settles in-flight requests.
- **Claude Code sign-in is picked up without a restart.** A blocked send and the
  connect card re-check `claude`, so signing in from a terminal takes effect on
  the next send.
- **A silent Claude Code turn no longer waits forever.** After 60 seconds
  without output the chat says it is still waiting; after five minutes the turn
  ends with an error and the process is stopped. Time spent waiting on a tool,
  including a write awaiting approval, doesn't count.
- **External MCP servers with spaces or symbols in their name work.** Tool calls
  route by the sanitized name the model sees.
- **Stopping a turn stops its tools.** The stop signal reaches tool execution, a
  failing tool returns an error to the model instead of ending the turn, and
  external MCP calls are skipped once stopped.
- **Extended thinking with a small output limit no longer fails with HTTP 400.**
- **A corrupt semantic index rebuilds instead of crashing on first search.**
- **Streaming keeps a character split across the final chunk and releases the
  connection on errors**, for Claude, Ollama, and OpenAI-compatible backends.
- **A brief Ollama outage no longer disables agent and reasoning mode until
  restart.**
- **Large rewrites no longer freeze the diff view.**
- **"Open in browser" for artifacts applies the same content security policy as
  the in-app frame.**
- **Cloud replies over 1 MB are reported and skipped instead of saved as empty
  notes**, and one failed reply no longer stops the sync.

## [0.29.0] — 2026-09-12

### Added
- **Choose how each chat turn works.** The composer now presents a single
  Ask / Plan / Act control, making tool and write authority visible before a
  request is sent.

### Changed
- **Companion has a more focused visual system.** Chat, Research Desk, review
  surfaces, controls, typography, spacing, and status treatments now share the
  same Obsidian-native design language in light and dark themes.
- **Agent activity is easier to scan.** Tool chips show useful paths and queries
  instead of raw JSON, long-running work has clearer status text, and replayed
  tool calls preserve their readable labels.
- **The product documentation now leads with real workflows.** The README and
  guides use current, higher-quality captures and a shorter path from setup to
  Claude Code, local models, research, and reviewed edits.
- **Desktop end-to-end tests reuse one hidden Obsidian session.** The harness no
  longer repeatedly opens, closes, or foregrounds the app for every scenario.

### Fixed
- **Interrupted Claude Code turns survive restarts.** In-progress conversation
  state is persisted, recovered on load, and resolved without losing the task
  record when the process or app exits unexpectedly.
- **Mobile chat and indexing stay responsive under load.** Semantic work is
  bounded and recoverable, batch enrichment coalesces reindexing, and chat
  controls remain usable at narrow widths.
- **Provider and agent status reflects the actual backend.** Local model labels,
  fallback errors, write-mode restoration, and tool names now describe what
  Companion is really doing.

## [0.28.0] — 2026-09-06

### Added
- **Use a signed-in Claude Code subscription for desktop chat.** Companion can
  stream through the installed Claude Code CLI, keep one resumable session per
  conversation, expose the same confirmed vault tools as agent mode, and start
  a fresh session after an abort or exited process.
- **Review edits directly in the editor.** Rewrite and agent edit proposals can
  render as word-level inline changes on an open note, with independent
  acceptance or rejection for each hunk and an editor-selection action.
- **Use the MCP 2025-06-18 protocol surface.** The loopback bridge now supports
  negotiated sessions, resources, prompts, session deletion, and structured
  block-level `note_patch` operations behind the existing write gate.
- **Inspect and extend the vault ontology from agent tools.** `ontology_get`
  describes the resolved registry, while `ontology_propose` validates a new
  schema note before asking for write confirmation. Typed writes report their
  conformance result.
- **Run portable `obsidian-agent` skills from chat.** The slash palette includes
  the pinned universal skill registry and composes the selected skill into one
  turn without changing the user's message.

### Changed
- **Desktop setup closes the loop.** First run can offer Desktop integrations
  after the credential and consent steps, and the Claude Code availability
  probe survives unrelated settings saves.
- **Bundle growth is now a release gate.** CI reports the largest production
  inputs and rejects `main.js` above the repository's explicit byte budget.

### Fixed
- **Claude Code tool authority stays scoped to its conversation.** Every live
  CLI session owns an ephemeral loopback bridge and token, so another
  conversation cannot replace its approval callback, agent mode, or Plan Mode
  state; session teardown also closes that bridge.
- **The MCP HTTP route is exact.** Authenticated requests to paths that merely
  start with `/mcp` now return 404 instead of reaching the JSON-RPC handler.
- **Production XML serialization uses the patched dependency.** The transitive
  `@xmldom/xmldom` version is constrained to 0.9.12 or newer.

## [0.27.4] — 2026-08-26

### Fixed
- **Large source notes fail safely on mobile.** Notes above the mobile enrichment
  limit are rejected before the vault bridge reads or copies their content,
  avoiding renderer-memory exhaustion while leaving normal clips unaffected.
- **Inbox enrichment stays idempotent while metadata catches up.** A successful
  note leaves the pending list immediately, and repeated invalid structured
  output stops the mobile batch instead of multiplying repair requests across
  every remaining note.

## [0.27.3] — 2026-08-26

### Fixed
- **A clip enriches once, no matter how it arrives.** Automatic, Inbox, and
  organizer enrichment of the same note now share one lane instead of running
  against each other, and enrichment that begins after the plugin unloads stops
  rather than sending content.

### Performance
- **A vault with no PDFs starts faster.** The PDF text extractor and its bundled
  worker load the first time a PDF is read, not at plugin load.

## [0.27.2] — 2026-08-24

### Fixed
- **Burst imports stay inside the current Obsidian session.** Clipper and agent
  arrivals enrich one at a time, isolate a failed note, and surface recovery in
  Activity instead of allowing an unhandled failure to interrupt later clips.
- **PDF imports stay within renderer memory limits.** Research imports read files
  sequentially, reject oversized files before allocation, and encode supported
  PDFs without retaining a per-character string chain.
- **Research evidence cannot silently outlive its PDF.** Drafting, auditing, and
  agent tools refresh bounded PDF fingerprints; changed evidence becomes stale,
  while unreadable or oversized sources fail closed with an actionable audit.

## [0.27.1] — 2026-08-18

### Changed
- **Settings are declarative and searchable.** The settings tab is built from
  `getSettingDefinitions()`, so every setting is reachable from Obsidian's
  settings search. `minAppVersion` is now **1.13.0**.

### Fixed
- **A second question in the same chat no longer fails with an API 400.** Only
  `role` and `content` are sent on the messages wire; the tool-trace and display
  fields stay in the UI.

### Removed
- Every `!important` in `styles.css`; the inline artifact height is a CSS
  custom property.

## [0.27.0] — 2026-08-17

### Added
- **Pick a local endpoint model from a list.** Every chat model picker lists the
  models an OpenAI-compatible endpoint serves, and picking one writes it to
  settings, so the picker, the chat header, and the router agree. The endpoint
  model and endpoint embedding model settings gain **Detect** and a dropdown,
  matching their Ollama siblings.

### Fixed
- **An endpoint with no model id set stays selectable.** An unset id previously
  hid the endpoint from the model pickers entirely.

## [0.26.2] — 2026-08-16

### Fixed
- **Clips Companion typed on arrival stay visible.** The Source Inbox lists
  already-typed clips instead of reporting inbox zero, so automatic enrichment
  no longer looks like nothing was captured.
- **A clip that arrives without the template's properties is reported.** Web
  Clipper setup marks it as needing attention and names the mismatch instead of
  waiting indefinitely for a note that cannot come.
- **Web Clipper setup matches how the clipper imports.** The steps import the
  saved `.json` file and place an untriggered template first in the list, and
  saving that file is the primary action that starts verification.

## [0.26.1] — 2026-08-15

### Added
- **Route to Obsidian's own CLI setup.** When the Obsidian CLI is unavailable,
  Desktop integrations offers **Open Obsidian CLI settings** and names both of
  Obsidian's steps: the **Command line interface** switch, then **Set up CLI to
  work in the terminal → Register**, which places the command on `PATH`.

### Fixed
- **Credentials survive a secret store that refuses the write.** Each credential
  is confirmed by reading it back before it is removed from `data.json`, per
  field, so a backend that drops or rejects a write leaves the credential in the
  file instead of losing it from both places. Settings distinguishes an Obsidian
  without secret storage from a store that refused.
- **An installed Obsidian CLI no longer reports as missing.** Detection tells a
  CLI that ran and failed apart from one that is absent, carries the matching
  remedy for each, and looks at every registration target plus the CLI shipped
  inside Obsidian rather than depending on the app's `PATH`.
- **Chat spends one header row, not two.** Quick options and the activity
  indicator moved into the header row chat already had, and quick options
  replaced the settings gear its own sheet already offers.

## [0.26.0] — 2026-08-15

### Changed
- **Credentials move to encrypted secret storage.** On Obsidian 1.11.5 and later
  the API key, OAuth token, custom-endpoint key, Zotero and Brave Search keys,
  MCP bridge token, and both cloud tokens are stored in the device's encrypted
  secret storage instead of the vault's `data.json`, so they no longer ride vault
  sync. Existing plaintext credentials migrate on load, with a one-time notice to
  rotate anything a synced vault already carried. Earlier Obsidian versions keep
  the previous behaviour behind an explicit callout in settings.
- **First run asks for a credential first.** The ontology seed and embedding
  download offers are held back until Companion can chat, so a fresh install is
  not asked to consent to optional work before it has a key.

### Fixed
- **Completed activity clears itself.** Succeeded entries retire after a short
  interval instead of accumulating, and the drawer anchors to the Companion
  header rather than the viewport.
- **Wrapped controls keep their labels.** Controls that wrap onto multiple lines
  size to their content instead of clipping.
- **Empty Memory and Related panes explain themselves.** Both render a stated
  empty state instead of a blank pane.
- **MCP bridge tokens are always cryptographically random.** Token generation
  fails loudly where Web Crypto is unavailable instead of falling back to
  `Math.random`.
- **`obsidian-agent` installs from the published marketplace.** Desktop
  integrations and the docs use `obsidian-agent@cavi-ai`, and detection matches
  the published marketplace name so setup no longer skips `marketplace add`.

## [0.25.0] — 2026-08-11

### Added
- **Managed builds from plan notes.** Build now creates durable spec and tracker
  notes, then opens a native Build Runner with Start, Pause, Resume, Cancel,
  progress, task state, and bounded output. Desktop runs Claude Code directly
  in the vault; mobile dispatches configured cloud routines one task at a time.

### Changed
- **Build controls stay inside Companion.** The previous clipboard command and
  static HTML tracker are gone. Responsive native controls update in place,
  preserve interrupted runs across restarts, and keep cloud task-boundary
  behavior explicit.

## [0.24.6] — 2026-08-11

### Added
- **Compact composer context manager.** Chat now keeps automatic context and
  added notes, folders, projects, PDFs, images, and webpages inside one
  accessible control that opens as a desktop popover or mobile sheet. Pending
  and failed webpage captures remain visible with retry and removal actions.

### Fixed
- **Desktop integrations open in Obsidian.** Node built-ins now load through
  Electron's runtime boundary instead of Chromium's module loader.
- **Chat confirmations clear promptly.** Ephemeral action feedback now dismisses
  after 1.8 seconds instead of obstructing the workspace.

## [0.24.5] — 2026-08-11

### Added
- **CLI-first desktop integrations.** Companion can inspect and set up Claude
  Code through the official Obsidian CLI and `obsidian-agent`, then open a
  terminal at the active vault without requiring MCP. Claude Desktop keeps an
  explicit, confirmed loopback MCP setup with backup and atomic config updates.

### Fixed
- **Anthropic agent chat accepts research tools again.** Outbound Anthropic
  tool schemas remove top-level JSON Schema unions that the Messages API
  rejects while preserving nested constraints and the original internal tool
  definitions.

## [0.24.4] — 2026-08-10

### Fixed
- **Published docs keep their routes.** The docs artifact reuses the page names
  the site already serves for this product, so existing documentation links
  stay valid across releases.

## [0.24.3] — 2026-08-09

### Fixed
- **Published docs render on the site.** The docs artifact now uses the same
  page layout as the other CAVI products, and heading anchors in the shipped
  pages resolve, so the site build no longer rejects the release.

## [0.24.2] — 2026-08-09

### Fixed
- **OAuth chat sessions keep working.** Chat requests preserve the OAuth
  credential instead of dropping it mid-session.
- **Anthropic model compatibility.** Model ids, capability detection, and token
  accounting follow the current Anthropic model surface.
- **Published docs reach the site.** The release artifact now carries the docs
  manifest and navigation the site expects, so a release refreshes the
  published documentation.

## [0.24.1] — 2026-08-09

### Fixed
- **Released docs reach the site again.** The release artifact now carries the
  guides beside the release facts, and its identity fields match what the docs
  site expects, so a release updates the published documentation instead of
  being rejected on ingest.

## [0.24.0] — 2026-08-09

### Added
- **Quick controls on every Companion surface.** Each view — chat, Source
  Inbox, Related notes, Memory, Research Desk, Workbench — opens a focused
  options menu for that page, with the settings entry last. The menu reads a
  fresh settings snapshot each time and writes toggles through the same save
  path as the settings tab, so the two can't drift.
- **Activity indicator.** Long-running work reports itself: determinate jobs
  show a real percentage, indeterminate downloads stay indeterminate rather
  than inventing progress, and a touch-safe drawer lists per-file detail. Work
  needing attention sorts above newer running work and carries its recovery and
  dismiss actions inline; a failed recovery stays actionable instead of being
  swallowed.
- **Web Clipper setup and verification.** A setup modal walks through installing
  the generated templates, and verification compares clipped notes against the
  expected type, schema version, and destination, so a stale or misconfigured
  clipper is visible instead of silently producing untyped clips.
- **Semantic index recovery.** Embedding failures are classified — missing
  built-in model, unreachable Ollama or custom endpoint, missing model, mobile
  loopback endpoint, index storage failure — and each carries the action that
  fixes it.

### Changed
- **The committed bundle is verified reproducible.** CI and the local gate lanes
  rebuild and fail if `main.js` or `manifest.json` differ from the committed
  copies.

## [0.23.0] — 2026-08-08

### Added
- **Batch-review Inbox links.** *Review all links* now opens one Git-style
  review modal with a collapsed accordion per note. Select whole notes or
  individual hunks, then apply the accepted set together; changed or unreadable
  notes are reported independently without blocking the rest of the batch.

### Changed
- **Enrichment is non-destructive by construction.** Source enrichment keeps
  the Markdown body byte-for-byte, preserves existing metadata, unions tags,
  and validates the final title, summary, schema fields, and source provenance
  inside the atomic write before anything reaches the vault.
- **Inbox batches stay responsive.** Enrich-all coalesces refreshes instead of
  rescanning the complete Inbox after every note, and stale scans stop as soon
  as a newer render supersedes them.

### Fixed
- **Mobile Inbox utility routing.** The Inbox shows the backend it will really
  use. A loopback desktop model is never called from mobile; Companion either
  uses a configured LAN/remote endpoint or asks before sending source content
  to Claude for the current session. Denial, missing credentials, endpoint
  changes, and credential rotation fail closed with actionable inline errors.
- **Inbox lifecycle cleanup.** Closing or refreshing the Inbox during an
  operation no longer leaves disabled controls, detached scans, unhandled
  rejections, or late writes after the plugin unloads.
- **Provider errors keep their cause.** Wrapped failures carry the underlying
  error, so the hint you see names the real problem instead of a generic one.

## [0.22.5] — 2026-08-07

### Fixed
- **Mobile settings and options respond again.** The overflow menu and the model
  picker used coordinate-based mouse menus, which touch WebViews don't deliver
  reliably, so tapping them did nothing. Both now open a touch-safe sheet with
  44px rows, Companion settings opens from it, and the fallback goes through
  Obsidian's own settings command when the mobile controller isn't available.
- **Accordion headers work as buttons.** Settings accordion summaries are real
  buttons styled flat, so the open state no longer depends on native
  `details` toggling alone.

## [0.22.4] — 2026-08-05

### Fixed
- **Research headers stop overflowing.** Between the 600px stacking breakpoint
  and the row's intrinsic width, the desk and workbench header rows now wrap
  instead of pushing the project switcher and action buttons past the edge of a
  narrow side pane.

### Changed
- **Settings loading is covered.** The `data.json` merge moved out of `main.ts`
  into `resolveSettings()`, with tests for the flat shape, the
  pre-`utilityBackend` and pre-engine migrations, and a full settings-tab render
  against a migrated config.
- **End-to-end settings coverage.** A Playwright suite drives real Obsidian
  through the settings tab, and the harness can seed a real `data.json` instead
  of only the pristine one a fresh install writes.
- **Release tooling is tracked at source.** The CAVI release-facts generator and
  its contract test live in this repository and are mirrored into the release
  repo, so a release can no longer delete them.

## [0.22.3] — 2026-08-04

### Changed
- **Settings are grouped.** The fourteen accordions now sit under three
  headings — Agent, Vault intelligence, and Files, memory, and privacy —
  ordered by the journey through them.
- **Settings stay put.** Changing auth mode, web search, the MCP bridge or
  client, cloud dispatch, or Ollama detection re-renders only that accordion
  instead of the whole tab, so the other sections no longer collapse and the
  scroll position holds.

### Fixed
- **Semantic index survives a lost WebGPU device.** A GPU session that dies
  mid-inference now rebuilds the pipeline on wasm and retries the batch, and
  later loads skip the WebGPU probe instead of failing the same way again.
- **Concurrent embeds share one rebuild.** Requests arriving during a rebuild
  await it rather than racing a second pipeline or reporting the model as not
  loaded.

## [0.22.2] — 2026-08-03

### Fixed
- **Mobile model options restored.** The compact mobile header hid the desktop
  model controls but only recreated Claude choices, making configured Ollama
  and OpenAI-compatible models disappear. The mobile picker now keeps those
  configured backends reachable and marks the actual active backend.

## [0.22.1] — 2026-08-01

### Fixed
- **Mobile chat redesigned.** The phone UI was a shrunken desktop panel; it's
  now a messenger-grade surface. The composer is a single bar — [+] · an
  auto-growing field (1 to ~6 rows, no forced minimum height) · [↑] — ~52px
  tall when empty instead of a 92px-plus box. Attached-context pills moved out
  of the input box into a single horizontally-scrolling tape above it that
  never wraps and disappears when empty. Per-message role labels are gone
  (bubble alignment shows the speaker), your messages are right-aligned clay
  bubbles, action chips shrink and dim until tapped, and the header's
  write-grant pill can no longer crowd the model name.

## [0.22.0] — 2026-08-01

### Added
- **Enrich with Claude (right-click).** The file-explorer menu on a note (and
  a command for the active note) runs a full enrichment pass behind one review
  modal: a meaningful collision-safe rename from a model-generated title, tag
  suggestions that reuse existing vault tags plus a one-line summary into
  frontmatter, wikilinks for unlinked mentions, and a copyedit lint pass. A
  step picker toggles each part (all on by default), and the review modal shows
  the rename, the frontmatter changes, and every content diff hunk with its own
  checkbox — nothing is written until the accepted subset is applied.
- **Enrich a whole folder.** The folder right-click runs the same pass across
  every note in the folder (recursively): one step picker, then a review modal
  per note.
- **Organize notes into subfolders.** The folder right-click infers a
  subfolder per note from titles and summaries in one batch call (preferring
  existing subfolders), then shows the proposed old path → new path layout in
  the review modal and executes only the accepted moves.

## [0.21.0] — 2026-07-29

### Added
- **The agent runs on local models.** Vault tools now go over Ollama's native
  function calling, so agent mode works fully local instead of degrading to
  plain chat. Models without tool support fall back to chat with an explanatory
  notice.
- **Per-model capability detection.** Ollama models are inspected through
  `/api/show` and cached: agent mode and the chat toggles gate on the selected
  model's tools/thinking metadata, settings list every model with capability
  badges, and the composer shows a reasoning indicator when the backend thinks
  before answering.
- **Web search and web fetch tools.** `web_search` (DuckDuckGo by default,
  Brave Search with a key) and `web_fetch` (one public page as bounded readable
  markdown) are available to the chat agent and the MCP bridge. Both are off by
  default and configured under *Agent*.
- **MCP client — the agent uses external MCP servers.** Add servers under
  *External tools* over streamable HTTP or, on desktop, stdio. Their tools are
  namespaced `mcp__<server>__<tool>`, confirmed like a vault write, excluded in
  Plan Mode, and tested from settings.
- **PDF RAG.** Vault PDFs join the semantic index, chunked so no chunk crosses a
  page boundary and every chunk carries its *Page N* locator, so snippets and
  evidence keep page citations. Toggle *Index PDF text* (on by default);
  unreadable or encrypted PDFs skip without aborting a build.
- **Organize clippings.** A command that enriches any unenriched inbox clip,
  infers a domain folder per clip in one batch call (preferring existing
  folders), and files accepted moves into `<Organized folder>/<domain>/` after a
  review modal shows old path → new path.

### Fixed
- **The artifact-everything loop.** Past `claude-html` blocks in the request
  acted as few-shot examples, so one artifact made every later turn an artifact;
  older assistant turns now send an elided placeholder while the latest stays
  intact for edit follow-ups. Settings saved before 0.12.1 that still carry the
  "prefer producing an artifact" system prompt are migrated to the
  current default; customized prompts are untouched.

## [0.20.0] — 2026-07-28

### Added
- **Guided cloud setup.** *Agent in the cloud* settings show a live ✓/✗
  checklist for dispatch and replies that updates as you type, and replies gains
  a **Test connection** button that reads the configured folder over the
  Contents API and reports inline.

### Fixed
- **Inbox enrichment on thinking models.** Utility extraction now requests JSON
  against a field-derived schema, disables thinking on Ollama, and raises the
  token budget, so models like qwen3 no longer spend the budget on hidden
  reasoning and return an empty reply.
- **Agent acts instead of planning.** With a tool available, the agent
  instruction requires performing the action and forbids substituting a plan
  artifact or task checklist for it.
- **Cloud pull failures** append the same offline/error hint dispatch does.

## [0.19.0] — 2026-07-28

### Added
- **Zotero imports resolve themselves.** `research_source_import` with
  `source_kind: zotero` and a `zotero_key` fills the missing title, authors,
  publication date, publication, DOI, url, and abstract from the configured
  Zotero library. A failed lookup still imports the key and reports
  `zotero_resolved: false`.
- **Zotero settings.** User id and optional API key under *Scholarly
  discovery*. Requests fire only on an explicit import.

## [0.18.0] — 2026-07-28

### Added
- **Graph neighborhood in Related notes.** The panel gains a Connections
  section: backlinks, outgoing links, and typed ontology relations from
  frontmatter, grouped by relation key. Unresolved targets render muted.

### Fixed
- **First streamed paint.** The first flush of a turn renders immediately
  instead of being throttled away, so a turn no longer stays blank.

## [0.17.0] — 2026-07-28

### Changed
- **Streaming pipeline consolidation.** Chat and agent turns now share one
  `TurnRenderer` (throttled markdown, thinking panel, usage, artifact chip)
  instead of two hand-mirrored copies.
- **One next-step decision for research.** The desk and workbench next-action
  lists derive from a single continuation-step decision, so they can't drift.
- **One JSON repair loop.** Draft and revision coordinators share
  `completeJsonWithRepair`. No user-facing behavior change in this release.

## [0.16.0] — 2026-07-28

### Added
- **Wire into the graph.** The source inbox gains a second section: enriched
  notes that still mention other notes without linking them, each with a
  one-tap *Review* into the diff link flow. Ingestion now ends wired in, not
  filed away.
- **Inbox ribbon badge.** A new inbox ribbon icon shows the pending-clip count
  and opens the source inbox.

### Changed
- **Related notes on mobile.** The chat ⋯ menu now opens the related-notes
  panel (link suggestions + semantic neighbors).

## [0.15.1] — 2026-07-28

### Added
- **Fallback to any local backend.** The Auto chat backend now falls back to a
  configured OpenAI-compatible endpoint (LM Studio, mlx-lm, …) when Ollama
  isn't reachable — not just to Ollama.
- **Stale clipper-template detection.** Exported Web Clipper templates carry a
  schema fingerprint; when schemas, the inbox folder, or base tags change,
  Companion flags the templates as out of date (notice on load, status under
  *Source capture*) so you can re-export.
- **Rebuild offer on embedding switch.** Changing the built-in embedding model
  or engine now offers to rebuild the semantic index instead of silently
  invalidating it.

## [0.15.0] — 2026-07-28

### Added
- **Web Clipper schema sync.** The *Export Web Clipper templates* command (and
  a button under *Source capture*) writes clipper templates generated from the
  source schemas into `Claude/Clipper templates/`. Imported into the official
  Web Clipper, clips land in the inbox already typed — `type`, `source`, and
  every page-known field stamped — instead of clip-then-convert.
- **Source inbox view.** A touch-first triage panel listing every inbox file
  that isn't typed yet, with one-tap enrich and *Enrich all*. Open it with
  *Open source inbox (clip triage)* or from the mobile chat menu.
- **OpenAI-compatible local endpoint.** A third provider targets any `/v1`
  server — LM Studio, mlx-lm, vLLM, Jan — as the chat backend, the utility
  backend, or the embedding engine, including Apple-silicon-optimized servers
  like `mlx_lm.server`.
- **Built-in embedding model picker.** Three on-device embedding models
  (xs/s/m); switching rebuilds the index automatically.
- **Utility/chat model split.** Utility work (tagging, summaries, ingestion)
  can run on its own smaller Ollama model while local chat keeps a bigger one.
- **Mobile chat toggles.** The mobile ⋯ menu now carries Act on vault, Plan
  mode, memory ingest, and Source inbox — previously desktop-only.

### Changed
- **Enrichment respects clipper-stamped fields.** Values the clipper already
  wrote (title, author, site, published…) are trusted as-is; the utility model
  is only asked for what the page couldn't say and never overwrites them.
- **Build handoff works without MCP.** The Claude Code build command drives the
  tracker through the official `obsidian` CLI when the bridge is off or writes
  are disallowed.
- **Mobile UX.** Code-block copy is always visible on touch; message actions,
  send, and context buttons are 44px touch targets; the browser-only
  *Open artifacts in* setting no longer shows on mobile; token fields size
  fluidly.

## [0.14.1] — 2026-07-27

### Changed
- **Vault workflow renamed.** The *Frontmatter audit* workflow's id is now
  `frontmatter-normalizer`, matching its skill and command in the
  obsidian-agent plugin. Its slash command changes with it:
  `/frontmatter-audit` becomes `/frontmatter-normalizer`. The workflow's display
  name and behaviour are unchanged.

### Added
- **Catalog drift test.** `registryDrift.test.ts` holds the workflow catalog to
  the capability registry in the universal obsidian-agent plugin: every
  Companion workflow must resolve to a portable registry entry with matching
  name, and every portable entry must have a workflow. The registry is read at
  test time only and the suite skips when the submodule is absent, so
  obsidian-plugin still builds and tests standalone.

## [0.14.0] — 2026-07-27

### Added
- **Plan Mode.** A composer toggle next to *Act on vault*: Claude explores the
  vault with read-only tools and ends the turn with a concrete plan — what it
  would create or change, where, and why — instead of attempting writes. Write
  tools and the edit-proposal tool are both withheld for the turn regardless of
  the allow-writes setting. The mode is per conversation and never persisted.
- **Your own slash commands (prompt templates).** Every markdown note in the
  templates folder becomes a `/command` in chat: frontmatter carries the name,
  description, and optional per-turn `model` and `context` overrides; the body
  is the prompt. `{selection}` and `{active_note}` are substituted from the live
  editor at run time and any other `{placeholder}` is left literal. The
  *Create prompt template* command scaffolds a note with the schema, and the
  chat palette refreshes as notes in the folder are added, edited, or renamed.
- **Attach page content from a URL.** Typing or pasting a link into the composer
  offers to attach the page; accepting clips it to clean markdown through
  Defuddle and adds it to the request context as an attached-page pill with
  pending and failure states. Nothing is fetched until the Attach click.
- **Templates folder setting** (default `Claude/Templates`), searchable from
  Obsidian's settings search.

## [0.13.0] — 2026-07-26

### Added
- **Capture-first Add source.** The Add source button no longer opens a form.
  The popup takes one gesture: **drop a URL or file**, **paste a link** (the
  page is clipped to clean markdown via Defuddle and **tagged automatically**
  from content, reusing existing vault tags), **choose a vault note** from a
  fuzzy picker, or **upload a file** (PDFs and binaries land in the project's
  `Sources/assets/` folder and import as asset-backed sources). Duplicates are
  detected against the project's canonical source ids.
- **Inline rewrite in the editor (Composer-style).** Select text and run
  *Rewrite selection with Claude…* from the command palette or the right-click
  menu: pick a preset (improve, fix grammar, shorten, expand, simplify, formal,
  casual) or type a custom instruction, then review the result as the same
  per-hunk red/green diff used everywhere else before it is applied. When the
  selection isn't unique in the note, the apply anchors at the editor offsets.
- **Triage clippings (one click, Research Desk).** Groups the clippings inbox
  into research themes with a single model call, tags each note with its
  `research/<theme>` tag (unioned, never clobbered), and writes a
  `Clippings/Triage.md` board with per-theme summaries, wikilinks, source
  URLs, and a potential project per theme. Un-typed clips are enriched through
  the existing typed-source pipeline first. Also available as the *Triage
  clippings folder into research themes* command.
- **New project from active note (Research Desk / command palette).** Drafts a
  sharp research question grounded in the open note, confirms through the
  create-project modal (title and folder pre-filled), imports the note as the
  project's first source (clip URL preserved), and lands on the Discover tab
  with a pre-derived query so the preliminary OpenAlex/Crossref/arXiv search is
  one click away.
- **Sharpen with Claude (claim creation).** Rewrites a draft claim proposition
  as one precise, defensible sentence, grounded in the evidence items checked
  in the modal — the model is instructed to introduce no facts beyond them.
  Preview with Use rewrite / Dismiss; the draft is never silently overwritten.
- **Draft with Claude (evidence review).** Generates a one-to-three-sentence
  interpretation of the excerpt, grounded in source + locator, into an
  editable field that saves with the review decision.
- **`ResearchRepository.updateEvidenceInterpretation()`** — replaces or
  appends an evidence note's `Interpretation:` block in place; everything else
  in the note stays byte-identical.

### Changed
- **Research onboarding copy.** Every workbench tab now states what the step
  is and why it matters (with BUILD step numbers), empty states include a
  concrete example record, and the Desk empty state explains the
  sources → evidence → claims → outline → draft trail in plain language.
- **Create project modal is dedicated.** It explains the trail, auto-suggests
  the folder from the title, offers *Draft with Claude* for the research
  question, takes an optional audience, and lands on the Sources tab after
  creation.
- **Version 0.13.0.**

### Fixed
- **New project from active note works from the Desk.** The Desk leaf steals
  the active view, so the flow saw "no note" and the button could hide; the
  plugin now tracks the most recently focused markdown file and both the Desk
  button and the command fall back to it.
- **Dropped .md sources strip frontmatter** from their captured content,
  matching the note-picker import path.
- **Mobile source capture.** The desktop-only drag-and-drop zone is hidden on
  mobile (paste/upload/pick remain); the rewrite modal shows its ⌘/Ctrl+Enter
  shortcut hint.
- **CRLF frontmatter is parsed.** Every frontmatter reader (research records,
  vault tools, unlinked mentions, memory consolidation, semantic chunking)
  accepts `\r\n` delimiters, so notes written on Windows are no longer treated
  as frontmatter-less.
- **The capture modal recovers from a failed note import** instead of staying
  stuck on the busy state; a cancelled note picker clears the status line, and
  a failed multi-file read reports instead of throwing.

## [0.12.2] — 2026-07-24

### Fixed
- **Settings appear in Obsidian's settings search (1.13+).** The settings tab
  now implements `getSettingDefinitions()` with search-metadata-only entries
  (name/description/aliases, no controls) covering every section.
- **Mobile artifact height.** Inline artifacts were capped only by the desktop
  pixel setting (default 640px), so one artifact ate nearly the whole phone
  screen; on mobile the frame now caps at 52vh and the artifact-bar buttons
  are touch-sized.
- **Mobile usage gauge.** The context-window strip now has a faint full-width
  track — at low usage the lone fill segment read as a stray dash.
- **Community-store scan findings.** Restored a dropped `:focus-within`
  selector in styles.css (the "Unexpected }" risk), replaced the two
  `document.createElement` calls with Obsidian's detached `createDiv`, wrapped
  the MCP server's listen-error rejection in an `Error`, and switched a
  settings fragment to `activeDocument` (popout-window safe). Release workflow
  now attests build provenance for `main.js`, `manifest.json`, and
  `styles.css`.

### Changed
- **Unified agent narrative in settings.** Agent mode, the MCP bridge, and
  cloud sessions are now presented as three surfaces of one agent: a new
  *Agent (act on your vault)* group holds the in-chat tool settings, and the
  bridge/cloud sections are retitled to match.
- **Cloud session setup is guided.** A numbered checklist walks through
  routine creation → fire URL/token → replies; dispatch failures now include
  the provider-aware offline hint.
- **Semantic search now ships on by default.** A one-time first-run prompt
  offers the on-device embedding-model download; until it's downloaded every
  path stays keyword-only (no implicit network fetch). The *Search vault*
  context and related notes upgrade automatically once the model is in place.
- **Typed source capture and vault ontology now ship on by default.** Source
  capture asks for one-time consent before the first automatic enrichment
  (declining switches to manual-only via the *Enrich note as source* command).
  The ontology offers to create the default schemas on first run; until seeded
  it stays fully latent — `note_create` no longer advertises `type`/`properties`
  against an empty registry.
- **Enrichment preserves your tags.** Typed source capture unions its base tags
  with a clip's existing tags instead of replacing them.
- **Enrichment failures are actionable.** The failure notice now includes the
  provider-aware hint (offline, Ollama down, auth) instead of "see console".
- **Ontology schema errors surface.** Startup and seed loads report schema
  errors in a notice instead of only the console.

### Removed
- Dead typed-graph projection module from the ontology package (never wired).

## [0.12.1] — 2026-07-24

### Added
- **"Act on vault" is on by default.** Chat can create and edit notes, canvases,
  and bases — not just narrate the vault. Every write still asks for confirmation
  first. A composer toggle flips it per session, and it hides on local sessions.
- **Chat text size control.** A slider in the model-controls popover sets the
  chat font (default 14px), independent of Obsidian's editor font.
- **Implement button on plans.** A plan reply now offers *Implement*, which runs
  its build tasks in-app through agent mode to make the vault changes, alongside
  the existing *Build* (Claude Code) handoff.
- **Artifact templates + charts.** Beyond plans, the design system now covers
  audit/report, comparison, dashboard, diagram, and explainer layouts, with a
  no-library chart kit (CSS bars + inline SVG) for audits and dashboards.

### Changed
- **Answers default to Markdown.** Artifacts are produced only for deliverables
  that benefit from visual structure, using the template that fits the request,
  instead of forcing every reply into a plan-shaped HTML document.
- **Slash menu.** Full-description hover tooltips on every command; `/daily`
  renamed to `/dailynote` (with `daily` kept as an alias) so it no longer reads
  as the `/daily-rollup` activity review.

### Fixed
- **Streaming artifacts no longer dump raw HTML.** While a `claude-html` artifact
  (or any bare/`html`-fenced HTML document) streams, a compact "Building
  artifact…" chip shows in its place until the sandboxed iframe renders.
- **Accent color.** The streaming and agent tool-chip status dots use the Claude
  clay accent instead of Obsidian's blue.

## [0.12.0] — 2026-07-23

### Added
- **Credential-aware onboarding.** The empty state and an in-chat setup card
  adapt to which credentials are configured, and typed input is never discarded
  when the setup card appears.
- **Model presets.** Claude Sonnet 5 and Fable 5 are selectable; Sonnet 5 is the
  new default.
- **Command chips.** Slash-command and workflow invocations render as a compact
  chip instead of a bubble of raw prompt text.
- **Delete conversations from the history picker** with a two-tap confirm.
- **Visible, revocable session write-grant pill** in the chat header.
- **Memory view and consolidation on mobile** (session capture stays desktop).

### Changed
- **Settings redesign.** Connect-first layout, a privacy accordion, the chat
  backend promoted, and numeric-field validation.

### Fixed
- **Semantic search on desktop.** Force the web/WASM embeddings backend — the
  built-in engine was dead on desktop.
- **Stream errors keep and persist partial text** and add a Retry button.
- **Truncation notice** shows accurate copy and a retry-with-higher-limit action.
- **Attachments survive failed sends and Regenerate.**
- **Backend pill** updates live (~10s and on send) and skips no-op pill rebuilds;
  the embedding settings section re-renders in place with an Ollama model dropdown.
- **Mobile:** Enter inserts a newline, tune knobs move into the ⋯ modal, and
  unconfigured cloud actions are hidden.

## [0.11.2] — 2026-07-23

### Changed
- **Redesigned the mobile chat composer** for phones.

### Fixed
- **Provider-aware error hints:** no "ollama serve" suggestion for offline
  Claude, 529 and Chromium "Failed to fetch" recognized as network failures, and
  tighter rate-limit matching (`rate_limit` / `rate limit` / `too many requests`).

### Security
- Bumped transitive dependencies (sharp, adm-zip, fast-uri, js-yaml,
  brace-expansion) closing 8 high-severity advisories.

## [0.11.1] — 2026-07-21

### Changed
- **Mobile composer is now a single thumb row.** Send is a circular arrow-up
  icon button inside the input row (`[+] · input · ↑`), switching to a square
  stop icon while streaming. The context-window usage gauge collapses to a
  thin 2px strip along the top of the composer instead of occupying a second
  band, and the input pill keeps a 16px font to avoid iOS zoom-on-focus.

## [0.11.0] — 2026-07-15

### Added
- **Research Workbench — a vault-native, provenance-preserving research
  system.** Projects, sources, evidence, claims, questions, and documents are
  ordinary typed Markdown notes; the vault stays the source of truth. Sources
  carry content fingerprints so drift is detectable; evidence cards require an
  exact excerpt and must be explicitly reviewed (with a locator) before they
  count as trusted; claims keep supporting, challenging, and contextualizing
  evidence structurally separate. An Audit tab flags broken references,
  unsupported claims, stale fingerprints, and unreviewed evidence. Nine new
  MCP research tools expose the workflow to Claude Code (two read-only, seven
  gated behind *Allow MCP writes*), and a `/research-workbench` command +
  skill ship in the Claude Code plugin.
- **Scholarly discovery.** The Workbench's Discover tab searches OpenAlex,
  enriches through Crossref and arXiv, expands citation graphs, and imports
  candidates as provenance-stamped sources. Network requests fire only on
  explicit actions (Search, Expand, Rerank, Import) — never in the background —
  URLs are scheme-checked before use, and results cache locally with a
  configurable lifetime. On by default; toggleable in settings.
- **Claim-grounded section drafting.** The Draft panel writes one section at a
  time from reviewed claims, validates the model's output deterministically,
  and records a provider/model/evidence envelope so sections flag themselves
  when edited or when their grounding drifts.
- **Web sources auto-capture as clean readable markdown.**
  `research_source_import` fetches a web source's page and reduces it to
  article markdown via Defuddle (MIT, Steph Ango — the Obsidian Web Clipper
  engine) with third-party extractor APIs disabled, so a pasted URL becomes
  fingerprinted captured text instead of a bare link. Capture failures fall
  back to metadata-only imports.
- **Full-spec Obsidian Bases generation.** `base_create` now covers all four
  view types (table, cards, list, map), recursive and/or/not filter groups,
  and column summaries — the 14 built-in aggregates plus custom summary
  formulas — validated with actionable errors.
- **Canvas groups.** `canvas_create` supports JSON Canvas 1.0 labeled group
  nodes; nodes opt in via a `group` field and the auto-layout grids them
  inside an auto-sized group box.
- **Evidence deep links and claim callouts.** Evidence notes anchor their
  excerpt with a `^excerpt` block reference (embed the exact quote anywhere
  with `![[note#^excerpt]]`), and claim notes render limitations as a
  collapsible warning callout.
- **kepano's Obsidian Skills vendored with attribution.** Steph Ango's
  [obsidian-skills](https://github.com/kepano/obsidian-skills) are pinned
  unmodified at `upstream/obsidian-skills/` as the canonical format reference
  for our Bases, Canvas, and Obsidian-Flavored-Markdown emitters (see
  `NOTICE`).
- **Companion keeps the active work in context.** Empty Chat now surfaces one
  relevant workspace card for the active note or research project instead of
  making users choose a subsystem first. Research Desk and the advanced
  Workbench can return to Chat with the canonical project already attached,
  while ordinary notes stay note-focused and unrelated research stays hidden.
- **Research Desk is the new guided daily research view.** It keeps one active
  project in focus with stage and document progress, an explainable next best
  action, pin/dismiss controls, a focused attention queue, project switching,
  and contextual handoffs into the advanced Research Workbench. The responsive
  interface is container-aware from narrow sidebars through wide panes.
- **Claim-preserving draft revision.** Draft sections can be revised from an
  explicit intent and current grounding packet, previewed before replacement,
  and accepted only after deterministic validation. The coordinator blocks
  malformed responses, stale grounding, unsupported citations, and silent loss
  of required claims.
- **Real Obsidian research E2E coverage.** A disposable-vault Playwright harness
  exercises plugin startup, project continuity, guidance controls, every quick
  action, all nine advanced panels, responsive widths, and EPIPE/unhandled
  console monitoring against the production bundle.
- **Research Intelligence is now documented and covered end to end.** The
  Research Workbench's Intelligence tab provides automatically refreshed,
  local deterministic findings across contradictions, method differences,
  research gaps, and evidence quality. Optional, explicit model narratives show
  their provider and model, validate project-path citations, become stale after
  project edits, and never write to the vault. The narrator can follow the
  Current chat backend, use Claude only, use Local only, or be Disabled.

### Fixed
- **Research navigation remains usable at real sidebar widths.** Advanced tabs
  collapse into a compact selector, Research Desk cards stack without overlap,
  stage labels simplify when space is constrained, and controls retain named
  40px targets without horizontal overflow.
- **`/research` now opens the native Research Desk.** Selecting the slash
  command no longer inserts internal research-tool instructions or sends a chat
  request. It now opens the Research Desk, while the advanced Workbench remains
  available from contextual actions and the command palette.
- **Active research projects resolve from canonical metadata.** Project notes
  resolve to themselves, while Source, Evidence, Claim, Question, and Document
  records follow their explicit `project` relationship. Ordinary notes and
  folder placement alone no longer guess an owning project.

## [0.10.1] — 2026-07-09

### Added
- **`/frontmatter` slash command.** Review and normalize the active note's
  frontmatter from chat; related note commands consolidated into the slash
  palette.

### Fixed
- **Artifact hardening.** Enforced CSP on rendered artifacts, hardened
  external-open handling, and sharpened the interactivity check.
- **MCP bridge hardening.** Guarded vault-escape paths and hardened the
  loopback server.
- **Provider correctness.** Fixed auth headers, streaming fallback, and the
  model default.
- **Context handling.** Attachment MIME sniffing, context budget respected,
  drift and scoring guards.
- **Mobile.** Restored action icons and shrank the composer.

## [0.10.0] — 2026-07-09

### Added
- **Built-in embeddings — semantic search everywhere.** A bundled
  transformers.js worker embeds notes locally on desktop *and* mobile (no
  Ollama required; Ollama remains available as an engine choice, with
  index migration and an explicit model download step). Semantic + keyword
  hybrid search now works cross-platform.
- **Vault ontology (phase 1, dormant by default).** Schema notes define typed
  frontmatter with inheritance; advisory conformance checking with safe
  auto-fixes, a typed graph projection, a seed command with 21 default types,
  and a compact type digest injected into the system prompt. When enabled,
  `note_create` accepts `type`/`properties`.

### Security
- Sixteen fixes from a dedicated audit: artifact CSP, path-traversal guards,
  bearer-token auth handling, OAuth gating, MCP server hardening, MIME
  validation, streaming robustness, and URL substring sanitization.

## [0.9.0] — 2026-07-06

### Added
- **Agent mode.** Claude works your vault with its own tools in chat —
  streaming tool use with expandable tool chips, write gating, and prompt
  caching for cheaper multi-turn agent loops.
- **Apply-to-note diff review.** Model-proposed edits render as per-hunk
  reviewable diffs; you accept exactly the hunks you want.
- **Link intelligence.** Unlinked-mention detection plus semantic neighbors
  merge into one ranked suggestion list; accepted mentions become
  diff-reviewable edits.
- **Consolidated memory.** Session digests merge into one evolving "What
  Claude Knows" note.
- **Multimodal attachments.** Vault PDFs and images, plus pasted screenshots,
  attach to chat as native multimodal blocks.
- **Native Canvas and Bases generation.** `canvas_create` builds Obsidian
  Canvas mind maps wired to real notes; `base_create` builds .base database
  views from your real frontmatter properties.

## [0.8.3] — 2026-06-26

### Added
- **Mobile redesign, phase 1.** Touch-first chat layout keyed on
  `.is-mobile`, tappable header, dedicated context button, curated mobile
  settings, and feature gating for desktop-only capabilities.

## [0.8.2] — 2026-06-16

### Changed
- **Store-review: removed all `eslint-disable` directives.** The community-store
  reviewer disallows suppressing its rules, so the previously-suppressed items are
  now fixed for real: `globalThis` → `window`, network `fetch` → `window.fetch`,
  and the desktop-only Node builtins (`http`, `fs`, `os`, `path`) are loaded at
  runtime via Electron's `window.require` so the bundle never statically imports
  them. No behavior change; the plugin still gates all of this off on mobile.

## [0.8.1] — 2026-06-12

### Added
- **In-app access disclosure.** Settings now opens with a plain-English "What
  this plugin accesses" summary — where data goes (only Anthropic / your local
  Ollama), which desktop features read files outside the vault, that semantic
  search reads every note, and that all filesystem access is off on mobile.

### Changed
- **Minimum Obsidian version is now 1.7.2** (required by the workspace
  `revealLeaf` API used to focus the chat/memory panels).
- **Community-store review compliance.** Popout-window-safe DOM access
  (`activeDocument` / `window.setTimeout`), iOS-safe regex (no lookbehind),
  stricter typing throughout, and a reduced-motion CSS rule without `!important`.
  CI now runs the official `eslint-plugin-obsidianmd` ruleset so these can't regress.

## [0.8.0] — 2026-06-09

### Added
- **Mobile support.** Companion now loads and runs on Obsidian mobile
  (`isDesktopOnly` is off). Capabilities that require Node/Electron — the local
  MCP bridge and Claude Code session import — are automatically gated off on
  phones, while chat, vault-aware context, and interactive artifacts work there.

### Changed
- **Store-compliant styling.** Every dynamic style now goes through Obsidian's
  `setCssStyles` instead of direct `el.style` assignment, per the community-store
  review guidelines.
- **Tooling moved to pnpm.** Build and test run on pnpm; `pnpm-lock.yaml` replaces
  the npm lockfile and the scripts are now `pnpm run …`.
- **Type-safety hardening.** Removed unsafe `any` assignments across the codebase
  for stricter types.

## [0.7.2] — 2026-06-07

### Added
- **@-mention to add context.** Type `@` in the chat to pull in your active
  note, your selection, linked notes, the entire vault, or any specific
  note/folder. Attached sources show as removable pills above the input — this
  replaces the old context-toggle chips for a cleaner chat.
- **Artifact "Open" is now a split button.** One click opens per your setting;
  the ▾ caret lets you pick a target one-off (in Obsidian full-screen, default
  browser, Chrome, Safari, Brave, or Firefox).

### Changed
- **Calmer "thinking" indicator.** A single breathing clay smiley sits to the
  left of the cycling word (fixed, so it never jumps as the word changes), with
  the smiley pulse and word fade synced at a 4:1 tempo (80 / 20 bpm). The old
  second "▍" cursor that fought it is gone.
- **Tidier composer.** The model switcher gained a chevron; the thinking /
  temperature / max-token knobs collapse into one "tune" button beside it; and
  Send now sits directly under the input.
- **Higher output caps.** The response-token default rose to 20k, and the
  artifact/plan cap to 32k, so rich tabbed documents finish instead of
  truncating mid-script (which broke their interactivity).

### Fixed
- **Artifact interactivity is reliable.** The design system + note-to-artifact
  skill now ship a robust tabs pattern (first panel visible by default;
  `addEventListener` over data-attributes, so no handler can dangle) and require
  the document to finish — so tabs/accordions actually switch.
- The MCP bridge status/menu moved into the header (the chip/status row is gone).

## [0.7.1] — 2026-06-06

### Changed
- **Chat controls, refined.** The model switcher now shows a chevron (clearly a
  dropdown); the thinking / effort / temperature / max-tokens knobs collapsed
  into a single "tune" popover, so the Send button is never buried.
- **Artifacts open your way.** A new **⛶ Fullscreen** button opens an artifact in
  a full-window in-app view, and a new setting ("Open artifacts in") lets you
  choose the in-app view (default), the system browser, or Chrome / Safari /
  Brave / Firefox.
- **Settings are tidier.** Every section past Connection & Behavior is now a
  collapsed accordion, so the settings tab opens clean.
- **Semantic search reaches Claude Code too.** The MCP `vault_search` tool now
  fuses semantic + keyword results (when the index is built), so Claude Code and
  Claude Desktop search your vault by meaning, not just keywords.

### Fixed
- **Build handoff uses the real bridge.** "Hand off to Claude Code" now drives the
  build through the working MCP `note_read` / `note_append` tools instead of a
  non-existent `obsidian` CLI.

## [0.7.0] — 2026-06-06

### Added
- **Semantic search (local embeddings).** Your vault is now searchable by meaning,
  not just keywords. A local Ollama embedding model builds a private vector index
  (chunked, incrementally re-embedded on save); the "Search vault" context and the
  Ask-your-vault command now fuse semantic + keyword results. Enable it and pick a
  model in Companion settings → Semantic search, then Rebuild.
- **Ask your vault, with citations.** When vault matches are attached, Claude cites
  the source notes inline as `[[wikilinks]]` so you can click straight through.
- **Related Notes panel.** A sidebar (command: "Open related notes panel") that
  tracks the active note and surfaces its semantically-related notes — Open or
  insert a `[[link]]` in one click. Finds connections that share no title words.
- `OllamaProvider.embed()` for the local embeddings endpoint.

### Notes
- Semantic features are off by default and degrade gracefully to keyword search
  when Ollama or the embedding model isn't available — nothing regresses.

## [0.6.2] — 2026-06-05

### Added
- **Local models in the chat switcher.** The model dropdown now lists detected
  Ollama models under a "Local (Ollama)" group; picking one routes the chat to
  that local model (no settings trip). Picking a Claude model routes back.

### Changed
- **Controls moved to the bottom composer.** Model switcher sits bottom-left,
  thinking/effort/temp/max on the right, and the context gauge + Send share one
  footer row — the top is freed for reading.
- **Header & chips cleanup.** Action icons top-aligned; the backend pill no longer
  indents out of the title; the `Context` label moved to its own line so the
  toggle and status rows share a flush-left edge; status pills now use the
  context-chips pill shape.
- **MCP pill** matches its sibling pills in size/shape and gains a caret marking
  it as a menu.
- **Ingest-on-save** is now an icon toggle in the header instead of a checkbox.
- **One ribbon icon** (Open Companion); the workflow and session-capture ribbon
  entries were removed (both remain in the panel's header bar).

### Fixed
- **Session memory** reads the vault base path via the official
  `FileSystemAdapter.getBasePath()` instead of an unchecked property cast.

## [0.6.1] — 2026-06-03

### Fixed
- **Responses no longer cut off silently.** Big outputs (manifests, artifacts, plans) were
  hitting the output-token limit and ending with no explanation. Now: the default cap is
  raised (4096 → 8192), artifact/plan/workflow runs request generous headroom, and if a
  reply *is* truncated at the limit the chat says so and tells you to raise "max" and
  regenerate (the API's `max_tokens` stop reason is finally surfaced).
- **Chat flicker.** Streaming now throttles the markdown re-render (~100ms) instead of
  re-rendering every animation frame, eliminating the flicker during long replies.
- **Blurry/glitchy text.** Dropped the `container-type` responsive containers (a Chromium
  quirk that rasterizes text on a fractional layer and blurs it); narrow-panel wrapping now
  uses plain flex-wrap. Crisp at every width.
- **Faux-interactive artifacts, guarded.** A validator checks that every artifact control
  (tabs, toggles) references a function actually defined in a `<script>`; mismatches are
  flagged in the console so a dead tab bar can't ship silently. (Unit-tested.)
- **Faux-interactive artifacts.** The design-system prompt now requires that any
  interactive control (tabs, accordions, toggles) ships the JS that makes it work —
  no more tab bars wired to functions that were never written.
- **Junk note titles.** Saved chats no longer take their title from your prompt. The
  indexer now produces a short descriptive **title** (alongside tags + summary), and
  notes are filed as **`YYYY-MM-DD — Title.md`** for a clean, dated structure.
- **Internal prompt templates are hidden.** Running a slash command or the plan/artifact
  generators no longer dumps the verbose instruction into the chat as your message — it
  shows a friendly label (e.g. "Generate an implementation plan") while the model still
  receives the full instruction.
- **Build now confirms before dispatch.** "Hand off to Claude Code" defines a plan note
  (a task checklist or numbered milestones), guides you when the note isn't one, and asks
  for confirmation — showing the detected task count and what it will create — before it
  writes notes and copies a command.
- **Build icon on plan notes.** Any note with `type: plan` frontmatter gets a **Build**
  icon in its header that builds *that* note. A new command, "Mark current note as a plan,"
  stamps `type: plan` so any checklist note becomes build-ready.
- **Plans are build-ready end to end.** "Generate implementation plan" now emits the visual
  artifact **plus** a parseable `## Build tasks` checklist, and saving it writes a
  `type: plan` note (to a configurable Plans folder) — so the plan renders beautifully *and*
  the Build icon can parse its tasks. One loop: plan → save → Build.

### Added
- **Vault Workflows in the chat.** The Claude Code plugin's portfolio is now native to the
  Companion: a **Workflows** picker (command, `/workflows`, ribbon, and a chat button) runs
  manifest personas (Product roadmap, Vault audit, Content plan, Research agenda, Risk
  register, Feature backlog, Infra design), Daily rollup, Map of Content, Source digest,
  Task harvest, and Vault synthesis — each grounded across your vault, producing an artifact
  or linked Markdown. No CLI required.
- **Build button on plan replies.** A plan generated in chat now shows a **Build** button
  right there — it saves the `type: plan` note and dispatches in one click.
- **Capture the in-app conversation into memory.** Ticking the **ingest** checkbox by
  Save now files *that conversation* into session memory (sanitized, shown in the Memory
  sidebar), instead of an unrelated CLI session — the coherent behavior.
- A **ribbon icon** and a **chat action-bar button** to capture a Claude Code session
  (previously command-palette only).
- A clear notice when no Claude Code sessions exist for the vault, instead of a silent
  empty picker.

### Security
- The **MCP bearer token** is now masked in settings (was rendered in plaintext).
- The MCP token can be **sourced from `$OBSIDIAN_COMPANION_MCP_TOKEN`**, keeping it out of
  this vault's (possibly synced) `data.json`. Connection snippets are share-safe by
  default (env reference or masked, with a Reveal toggle); Copy always copies the real,
  working command.
- The Cloud / Replies / MCP settings sections are collapsed into accordions to reduce
  accidental exposure and clutter.
- **Closed a CodeQL "incomplete multi-character sanitization" alert.** Tag-stripping in
  the artifact title/plan parsers now iterates until stable (an `stripTags` helper),
  so a crafted `<<b>script>`-style string can't reconstruct a tag in a single pass.

### Changed
- **Session-memory frontmatter** uses a snake_case schema (`session_id`, `source`,
  `git_branch`, `started_at`, `input_tokens`, …). Notes captured by 0.6.0 are migrated
  in place on re-capture (the writer still matches the `claude-session` key).

## [0.6.0] — 2026-06-03

### Added
- **Episodic session memory.** Capture Claude Code CLI sessions for this vault into
  sanitized digest notes — clean prose, the tools Claude ran, files touched, and
  provenance (model, branch, token usage, timespan).
  - Pure transcript parser (`memory/transcript.ts`) and first-class secret
    redaction (`memory/sanitize.ts`) — no text reaches the vault unscrubbed.
  - "Capture session memory…" command + a picker over this vault's sessions.
  - An "ingest" checkbox next to Save that also captures the latest session.
  - A "Session memory" sidebar listing captured notes, with open / re-ingest.
  - Idempotent: re-ingesting a session updates its existing note.
  - Settings: enable toggle, memory folder, ingest-on-save default.

### Changed
- Author/owner display name set to **Sasan Sotoodehfar** (was "CAVI", not a legal entity).

## [0.5.1] — 2026-06-03

### Fixed
- Hardening pass; adaptive Save button; release-workflow fix.

## [0.5.0] — 2026-06-01

### Added
- Initial public release: in-vault Claude chat, interactive `claude-html` artifacts,
  model/thinking controls, conversation history, slash commands, offline fallback,
  loopback MCP bridge, and cloud Claude Code sessions.

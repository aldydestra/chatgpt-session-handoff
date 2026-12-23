# Changelog

All notable changes to **ChatGPT Session Handoff** are documented in this file.

## v1.0.2 — Short-Chat Stats Clarity

- **Stats Bar Clarity (`src/index.js`, `src/core/i18n.js`):** When a conversation has fewer merged turns than the active tier's `recentFullTurns` threshold (e.g., 12 turns on `Balanced`/`Deep`), the stats bar now explicitly displays `semua N turn di bawah batas tier (M) — belum diringkas` (EN: `all N turns within tier limit (M) — none digested`). Also shows `(+X kar header/status card)` when handoff preamble + Status Card overhead exceeds markup savings on short chats.

## v1.0.1 — Hotfix: `budgetNum` Scope in Stats Refresh

- **Fixed (`src/index.js`):** Returned `budgetNum` and `budgetFit` from `computeSingleExport(opts)` so `refreshStats()` no longer throws `ReferenceError: budgetNum is not defined` before rendering live stats and attaching button/control click listeners.

## v1.0.0 — Target Token Budget, Constraints Status Card, Superseded Code Dedupe & Regression Fixture

- **Target Token Budget / Fit to Limit (`src/core/budget.js`):** Added quick budget selector (`Off`, `4K`, `8K`, `16K`, `32K`, `64K`, `100K` tokens) that progressively tunes `recentFullTurns`, superseded-code deduplication, code retention, long-output trimming, and digest length until output fits under the target limit.
- **Standing Constraints & Key Files in Status Card (`src/core/context-optimizer.js`):** `buildPinnedStatusCard` now extracts active repository file paths and imperative standing rules/constraints (ID & EN) across the full active branch so critical rules survive early-turn compression.
- **Superseded Code Block Detection (`src/core/code-filter.js`):** Detects repeated edits to the same file path or function/class signature across turns and collapses earlier versions into crisp `[Superseded code ... updated in recent turn #N]` placeholders while keeping the latest version intact.
- **Sanitized Regression Fixture (`tests/fixtures/sanitized-session.json`):** Added a real-world sanitized multi-turn fixture locking active-branch extraction, zero GenUI/`{...}`/`sandbox:` leaks, monotonic 5-tier sizing, descending version sort, constraints/key-files extraction, superseded code collapsing, secret redaction, and token budget fitting in CI.

## v0.9.1 — Bookmarklet Syntax Fix, CI Guard & Documentation

- **Fixed Bookmarklet Build (`scripts/build.mjs`):** Replaced naive full-line comment stripping + newline flattening (which turned two inline `//` comments into syntax errors) with a quote-/template-aware comment stripper preserving newlines. Decoded bookmarklet now passes `node --check` cleanly.
- **CI Bookmarklet Guard (`.github/workflows/ci.yml`):** Added automated syntax validation for `dist/chatgpt-session-handoff.bookmarklet.txt` via `vm.Script`.
- **README Documentation (`README.md`, `README.id.md`):** Added honest Bookmarklet usage instructions alongside size/browser-sync caveats recommending Tampermonkey for everyday use.

## v0.9.0 — Persistent Settings, Handoff Templates & Auto-Split Multi-Part (Chunking)

- **Settings Persistence (`src/core/settings.js`):** Automatically saves and restores active preset, **Advanced Settings**, `customRedactTerms`, `handoffTemplate`, and split options in `localStorage` (`cge_ui_settings_v1`), with a **Reset Defaults** / **Reset Default** button inside Advanced Settings.
- **Handoff Instruction Templates (`src/core/markdown.js`):** Added 5 bilingual (`ID`/`EN`) preamble templates selectable via dropdown: `General Handoff`, `Continue Coding`, `Debug / Audit`, `Write Docs`, and `Executive Summary`.
- **Auto-Split Multi-Part / Chunking (`src/core/chunker.js`):** Fence-safe Markdown splitter (never breaks inside open code blocks) with per-part `[Part i/N]` / `[Bagian i/N]` upload banners, optional **Pinned Status Card** on `Part 2..N`, clickable `[Part i/N]` preview tabs with 1-click copy, and automatic `.zip` download via the existing `buildZipBlob` writer.
- **Release Readiness (`docs/RELEASE_NOTES_v0.8.2.md`):** Verified Tampermonkey auto-update URLs (`@updateURL` / `@downloadURL`) and added copy-pasteable GitHub Release notes for tagging `v0.8.2`.

## v0.8.2 — Geometric ~2× 5-Tier Ladder, Refined Preset Names & Status Card Version Sort
- Renamed the 5 preset labels for clearer hierarchy: `Full`, `Deep`, `Balanced`, `Compact`, and `Brief` (retaining internal keys for compatibility).
- Re-proportioned the 5-tier ladder to an even ~2× geometric curve (`recentFullTurns`: `Deep` 36 with all code, `Balanced` 18 with all code, `Compact` 8 with 2 recent code blocks, `Brief` 4 with `roleMode: "both"` so the latest 2 User+Assistant exchanges stay intact for reliable AI handoff comprehension).
- Sorted `Versions / Hashes` inside `buildPinnedStatusCard` by prefix group and descending numeric segments (e.g., `RC13.29 · RC13.28 · RC13.25 · RC13.24 · v1.0.0`).

## v0.8.1 — Balanced 5-Tier Preset Curve & GenUI Spacing Fix
- Re-proportioned `Upper Balance` (`recentFullTurns: 24`, `digestEarlier: true`, `pinnedStatus: true`, `codeMode: "keep"`, `digestMaxChars: 280`) and `Balance` (`recentFullTurns: 10`, `codeRecent: 3`) in `src/core/utils.js` to eliminate the ~6× size cliff between `Upper Balance` and `Balance` (creating a smooth ~2× step-down across all 5 tiers).
- Fixed missing word/number spacing when stripping adjacent GenUI tags in `stripGenUiTags` (`integrity534/534` → `integrity 534/534`, `tests19/19` → `tests 19/19`).
- Enriched `Latest checkpoint` in `buildPinnedStatusCard` with the latest Assistant Markdown heading when present.

## v0.8.0 — Pinned Checkpoint Status Card
- Added deterministic `buildPinnedStatusCard` in `src/core/context-optimizer.js` to extract the latest version/RC tokens, truncated `SHA-256` checksum, strongest recent gate statuses (`PASS`, `BLOCKED`, `PENDING`, `FAIL`), and latest Assistant checkpoint summary strictly from the exported transcript.
- Integrated the Pinned Checkpoint Status Card above the Two-Zone history in `src/core/markdown.js` (enabled by default in `Balance`, `Lower Balance`, and `Ultra-Compact`).
- Added a bilingual `ID`/`EN` toggle (`#cge-pinned-status`) inside the Two-Zone settings panel in `src/ui/modal-shadow.js` and updated the badge to `v0.8.0 · Shadow DOM`.

## v0.7.2 — Template Interpolation Cleanup & Ultra-Compact Size Ordering
- Extended `stripGenUiInlineExpressions` in `src/core/context-optimizer.js` to remove residual Svelte/GenUI template interpolation placeholders (such as `{m.name}`, `{m.v}{m.unit} / {m.max}{m.unit}`, `{(m.v/m.max*100).toFixed(1)}% dari budget`, `{gate}`, `{s[0]}`, and `{Object.values(checked).filter(Boolean).length}/16 PASS`) outside fenced code blocks.
- Adjusted `Ultra-Compact` preset in `src/core/utils.js` from `recentFullTurns: 4` / `protectLastAssistant: 4` to `recentFullTurns: 2` / `protectLastAssistant: 2` so its output size sits strictly below `Lower Balance`.

## v0.7.1 — Quote/Brace-Aware GenUI Stripper, High-Signal Digest & Protected Recent Zone
- Rewrote `stripGenUiMarkup` in `src/core/context-optimizer.js` with a quote- and brace-aware scanner to eliminate JSX arrow-function (`onClick={()=>GenUI.copy(...)}`), ternary `>`, and nested `{#each [...] as m}` leaks without touching fenced code blocks.
- Upgraded `extractTurnDigest` scoring to skip opening progress narration, Markdown table headers, and standalone `[sandbox]` download labels while prioritizing concrete decisions, statuses (`PASS`, `BLOCKED`, `PENDING`), and metrics.
- Aligned `protectLastAssistant` with `recentFullTurns` in `Balance` (`8`), `Lower Balance` (`6`), and `Ultra-Compact` (`4`) so recent context stays un-trimmed by default.
- Enabled `collapseSandbox` by default in `Upper Balance` and `Balance` (raw `sandbox:/` links stay intact only in `Full`).
- Updated Two-Zone Markdown headings and filter notes in `src/core/markdown.js` to accurately report when recent turns are manually trimmed.
- Added regression tests covering nested JSX/GenUI cleanup, digest scoring, preset protection alignment, and honest header labels.

## v0.6.4 — Header Branding, Full EN Localization & Screenshots
- Updated modal header title to **ChatGPT Session Handoff** and version badge to `v0.6.4 · Shadow DOM`.
- Fixed remaining hardcoded Indonesian strings in `src/index.js` so stats, bulk selection count, checkpoint summary, and empty/no-match states translate cleanly in `EN` mode (`src/core/i18n.js`).
- Removed a duplicate `langBtns` listener block accidentally placed inside `refreshStats()` in `src/index.js`.
- Added live screenshots under `docs/screenshots/` and embedded them in `README.md` and `README.id.md`.

## v0.6.3 — Documentation, Badges & Userscript Auto-Update
- Configured repository metadata URLs (`@namespace`, `@homepageURL`, `@supportURL`, `@updateURL`, and `@downloadURL`) in `scripts/build.mjs` so Tampermonkey/Violentmonkey auto-updates work out of the box.
- Updated `README.md` with a direct 1-click Userscript install link, status/privacy badges, a browser support table, and a collapsible project structure section.
- Added [`README.id.md`](README.id.md) (Bahasa Indonesia).
- Updated `CREDITS.md` attribution wording; `upstream/` remains unmodified.

## v0.6.2 — Repository Rename (`chatgpt-session-handoff`) & CI
- Renamed package and build artifacts from `chatgpt-context-exporter` to **`chatgpt-session-handoff`**:
  - `dist/chatgpt-session-handoff.js`
  - `dist/chatgpt-session-handoff.user.js`
  - `dist/chatgpt-session-handoff.bookmarklet.txt`
- Added `.gitignore`, `CONTRIBUTING.md`, and `.github/workflows/ci.yml` (Node 18 & 20 tests + build + syntax checks).
- Kept `upstream/` **100% unmodified**.

## v0.6.1 — Userscript Launcher (`Tampermonkey` / `Violentmonkey`)
- Added `dist/chatgpt-context-exporter.user.js` with `// ==UserScript==` metadata (`@grant none`, `@run-at document-idle`, `@noframes`) and a lazy Shadow DOM floating button (`#cge-userscript-fab`) that performs zero network requests until clicked.
- Updated `scripts/build.mjs` to emit Console, Userscript, and Bookmarklet builds in one command.

## v0.6.0 — Secret Redactor & Bilingual UI (`id`/`en`)
- Added optional local credential/email masking (`src/core/redactor.js`) covering OpenAI, Anthropic, GitHub, Google, AWS, Stripe, Slack keys, JWTs, Bearer tokens, `.env` secrets, and email addresses, with a live redacted count badge.
- Added instant `ID`/`EN` UI toggle (`src/core/i18n.js`) persisted to `localStorage` (`cge_ui_lang`) and synced with Markdown handoff headers.
- Expanded unit tests to **14/14 passing**.

## v0.5.0 — Selective Bulk, Adaptive 429 & Crash-Proof Exporters
- Added Selective Conversation Picker tab with Active/Archived loading, search filter, checkpoint badges, and manual URL/ID paste workaround for unlocked Locked Chats.
- Added Adaptive HTTP 429 Rate Limiter (`src/core/rate-limiter.js`) with `Retry-After`, exponential backoff + jitter, and Pause/Resume/Abort.
- Added `localStorage` Resume Checkpoint (`src/core/checkpoint.js`).
- Added File System Access API streaming (`src/exporters/folder-stream.js`) and Fixed Batch ZIP with buffer reset (`src/exporters/batch-zip.js`).

## v0.4.0 — Modular Shadow DOM Edition
- Isolated modal UI inside `shadowRoot` (`mode: "open"`) to fix invisible checkboxes and `<select>` styling.
- Split monolithic script into `src/core/`, `src/ui/`, and `src/index.js` with 1-click presets, zero-dependency `scripts/build.mjs`, and `tests/core.test.mjs`.

## v0.3.0 — Token-Saver Edition
- Added line-based code-fence parser with 4 filter modes (`keep`, `recent`, `truncate`, `strip`), long-output trimming (`head_tail`, `head`, `drop`), live token savings estimate, preview textarea, and `@ocombe` attribution header.

## v0.2.0 — Single-Chat Active Branch
- Added active-branch traversal (`current_node -> parent`), Copy Markdown, and `.md` / `.json` downloads.

## v0.1.0 — Upstream Original (`upstream/chatgpt-exporter-original.js`)
- Unmodified copy of *ChatGPT Conversation Exporter* by `@ocombe` (`https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5`).
## [0.7.0] - 2026-12-22

### Added
- **Two-Zone Handoff** (`src/core/context-optimizer.js`, `src/core/markdown.js`): summarizes earlier turns into concise extractive takeaways while preserving full depth on the most recent turns.
- **GenUI/JSX & SVG cleanup**: strips ChatGPT layout tags (`<row>`, `<box>`, `<card>`, `<grid>`, `<text>`, `<Chart>`, `<AsyncImage>`, `{#each}`, `{#if}`, `{@body}`, inline `<svg>`) outside fenced code blocks without touching readable text or code examples, plus optional `sandbox:/` link collapsing.
- **Turn merging & narration filter**: merges consecutive Assistant nodes into single logical turns and optionally skips short intermediate progress messages (`"Saya akan..."`, `"I'll..."`) without dropping full turns.
- **Role filter (`Both` / `Assistant-only`)** and **Protect last M Assistant replies** to prevent aggressive trimming on the latest answers.
- **Custom Redact List** in `src/core/redactor.js` (comma or newline separated terms replaced with `[REDACTED_CUSTOM]`).
- **5-Tier Preset Matrix**: `Full`, `Upper Balance`, `Balance`, `Lower Balance`, and `Ultra-Compact`.
- **Simple / Advanced UI**: keeps the default modal clean with 5 preset pills, Redactor toggle, live token stats, and action buttons; nests granular controls inside an expandable `Advanced Settings` panel with full `ID`/`EN` localization.
- Expanded unit test suite to 20 passing checks covering GenUI stripping, turn merging, narration skipping, role filtering, extractive digests, custom redaction, and Two-Zone Handoff across all 5 presets.


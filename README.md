# ChatGPT Session Handoff

Continue long ChatGPT threads in a fresh session without burning context tokens—using a deterministic **Pinned Checkpoint Status Card**, **Two-Zone Handoff**, and a smooth **~2× 5-tier preset ladder** (`Full`, `Deep`, `Balanced`, `Compact`, `Brief`)—or back up hundreds of selected conversations straight from your browser without freezing the tab.

Everything runs inside your logged-in `chatgpt.com` tab—no external backend, no extra LLM calls, no tracking, and no manual token hunting. Personal and workspace accounts (Business, Team, Enterprise, SSO) work the same way.

[![CI](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml/badge.svg)](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-v1.0.2-10a37f)
![Privacy](https://img.shields.io/badge/privacy-100%25_client--side-blue)

English | [Bahasa Indonesia](README.id.md)

**Client-side only · Zero telemetry · `@grant none` · Zero dependencies**

## Preview

| Active Chat (Handoff) — ID | Selective Bulk — ID |
|---|---|
| ![Active Chat Handoff (ID)](docs/screenshots/active-chat-id.png) | ![Selective Bulk (ID)](docs/screenshots/selective-bulk-id.png) |

| Active Chat + Advanced Settings — EN | Selective Bulk — EN |
|---|---|
| ![Active Chat Advanced Settings (EN)](docs/screenshots/active-chat-en-preview.png) | ![Selective Bulk (EN)](docs/screenshots/selective-bulk-en.png) |

*Screenshots captured from **v0.8.2** on `chatgpt.com` (2× sharpened for readability), showing the 5-tier preset bar (`Full` / `Deep` / `Balanced` / `Compact` / `Brief`), expanded **Advanced Settings** with **Two-Zone Handoff** & **Pinned Checkpoint Status Card**, and the **Selective Bulk** tab in both **ID** and **EN**.*

## Getting Started

### Userscript (Everyday Use)

1. Add **Tampermonkey** or **Violentmonkey** to your browser.
2. Open [**`chatgpt-session-handoff.user.js`**](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js) and click **Install** (updates automatically from GitHub).
3. Visit [chatgpt.com](https://chatgpt.com) and press **↓ Session Handoff** at the bottom-right corner whenever you need it.

### Quick Console Run (No Extension)

1. While signed in on [chatgpt.com](https://chatgpt.com), open your browser's JavaScript Console (`F12` → **Console**).
2. Paste [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) and hit **Enter** to bring up the panel immediately.

### Bookmarklet (Optional Fallback)

1. Copy the entire contents of [`dist/chatgpt-session-handoff.bookmarklet.txt`](dist/chatgpt-session-handoff.bookmarklet.txt) (`javascript:...` URI).
2. Create a new browser bookmark and paste it into the **URL** field, then click it while on [chatgpt.com](https://chatgpt.com).

> **Heads-up:** Because the full zero-dependency tool is bundled inline (~184 KB URL-encoded, ~124 KB decoded), desktop Chrome/Edge/Brave/Firefox handle it best, while browser bookmark sync or mobile Safari may truncate large `javascript:` URLs. Prefer the **Tampermonkey Userscript** above for daily use and automatic updates.

## Two Workflows, One Panel

- **Active Chat (Handoff)** — Captures only the active branch of the thread you are viewing, compresses earlier turns into high-signal takeaways while preserving recent turns at full depth, pins a deterministic **Checkpoint Status Card** at the top, strips noisy GenUI/JSX markup, shows live character & token savings, and gives you **Copy Markdown**, a live preview pane, or direct downloads (`<title>_<id>.md` and `<title>_<id>.json`).
- **Selective Bulk** — Loads Active and Archived conversation lists separately (or accepts pasted `/c/<id>` URLs and raw UUIDs), lets you search and tick exactly what you want, optionally applies your active handoff/redactor settings, and saves everything into:
  - `markdown/<title>_<id>.md` (filtered or full transcript)
  - `json/<title>_<id>.json` *(optional raw API snapshot)*

  Files stream straight to a local folder in Chromium browsers, or split into standalone archives (`chatgpt-export-part-01.zip`, `part-02.zip`, …) everywhere else.

## 5-Tier Handoff Presets (~2× Geometric Ladder)

Each step down from `Full` to `Brief` trims transcript size along a balanced **~2× geometric curve** (~1.87×–2.34× per tier), eliminating steep size cliffs so every preset covers a distinct context budget:

| Tier | Mode & Roles | Status Card | Context Depth | Code Blocks | Long-Output Trim | Best For |
|---|---|---|---|---|---|---|
| **Full** | Raw archive (`User + Assistant`) | Off | All turns untouched | Keep all | Off | Complete backups & verbatim transcripts |
| **Deep** | Two-Zone (`User + Assistant`) | On | **36 recent turns** full + earlier digest (300 chars/turn) | Keep all | Off | Complex debugging & long architecture threads |
| **Balanced** | Two-Zone (`User + Assistant`) | On | **18 recent turns** full + earlier digest (240 chars/turn) | Keep all | Off | Everyday session continuation *(default)* |
| **Compact** | Two-Zone (`User + Assistant`) | On | **8 recent turns** full + earlier digest (200 chars/turn) | Last **2** code turns | Head+tail @ 2,000 chars | Tighter context windows & focused handoffs |
| **Brief** | Two-Zone (`User + Assistant`) | On | **4 recent turns** (2 User+Assistant exchanges) + earlier digest (160 chars/turn) | Latest **1** code turn | Head+tail @ 1,500 chars | Ultra-lightweight handoff ready for any AI |

All four optimized tiers (`Deep`, `Balanced`, `Compact`, `Brief`) automatically enable GenUI/JSX & SVG stripping, dead `sandbox:/` link collapsing, consecutive Assistant turn merging, intermediate narration skipping, and protection of recent turns against premature trimming.

## Designed Around Real Pain Points

- **Deterministic Pinned Checkpoint Status Card** — Extracts sorted version/RC tags (grouped by prefix and ordered descending, e.g., `RC13.29 · RC13.28 · RC13.25 · RC13.24 · v1.0.0`), truncated `SHA-256` checksums, strongest recent gate statuses (`PASS`, `BLOCKED`, `PENDING`, `FAIL`), and the latest Assistant checkpoint heading & summary directly from the transcript—no external AI calls required.
- **Two-Zone Context Compression** — Earlier turns are condensed into extractive takeaways that prioritize concrete decisions, gate statuses, and metrics (skipping boilerplate progress narration, table headers, and dead download labels), while recent turns remain intact at full depth.
- **Zero-Loss GenUI/JSX, SVG & Template Cleanup** — A quote- and brace-aware parser strips ChatGPT layout markup (`<row>`, `<box>`, `<card>`, `<grid>`, `<Chart>`, `<AsyncImage>`, `{#each}`, `{#if}`, `{@body}`, inline `<svg>`, JSX arrow functions, and residual `{...}` template interpolations) outside fenced code blocks while preserving word/number spacing and leaving code examples untouched.
- **No memory spikes or 100% ZIP freezes** — Direct folder writing keeps RAM flat on large archives; fixed batch ZIP mode flushes and resets its buffer after every chunk and releases object URLs asynchronously.
- **Built for HTTP 429 limits** — An adaptive request limiter respects `Retry-After`, backs off exponentially with jitter, and pairs with **Pause / Resume / Cancel** controls plus a `localStorage` checkpoint so interrupted bulk jobs resume right where they stopped.
- **Built-in & Custom Local Redaction** — Before copying or saving Markdown, toggle local masking for API keys (OpenAI, Anthropic, GitHub, Google, AWS, Stripe, Slack), JWTs, Bearer tokens, `.env` secrets, and email addresses, plus an optional **Custom Redact List** (comma or newline separated terms replaced with `[REDACTED_CUSTOM]`).
- **Clean Simple / Advanced Bilingual UI** — Runs inside an isolated Shadow DOM (preventing host CSS from hiding checkboxes or breaking selects). Keeps the default view uncluttered with the 5 preset pills, Redactor toggle, and live token stats, while tucking granular filters under **Advanced Settings**—complete with an instant **`ID`/`EN`** switch in the header.
- **Idle-friendly launcher** — The floating userscript button sits quietly until clicked; zero network requests fire on page load.

## Under the Hood

When triggered on `chatgpt.com`, the script reads your active session token from `/api/auth/session`, pulls conversation trees from `/backend-api/conversation/<id>`, and traces the live branch backward from `current_node` to `parent` so discarded edits and regenerations stay out of your handoff. From there, everything runs locally in browser memory: GenUI/template cleanup → consecutive Assistant turn merging & narration filtering → Pinned Status Card + Two-Zone digest → code/length filters → optional redaction → copy, download, or folder/ZIP packaging.

## Browser Support & Limits

| Capability | Chrome / Edge / Brave | Firefox / Safari |
|---|---|---|
| Active Chat Handoff (Copy, `.md`, `.json`) | Yes | Yes |
| Selective Bulk via Batch ZIP | Yes | Yes |
| Local Folder Streaming (File System Access API) | Yes | Falls back to Batch ZIP |

- **PIN-locked chats:** OpenAI excludes Locked Chats from standard list endpoints. Unlock a chat in your browser first, then paste its URL or ID into *Selective Bulk* to include it.
- **Scope:** This tool exports Markdown and JSON for fast backups and context handoffs. For the original standalone HTML viewer and attachment downloads, see [`upstream/chatgpt-exporter-original.js`](upstream/chatgpt-exporter-original.js).
- **Redaction caveat:** Pattern-based masking is helpful but never guaranteed complete—double-check sensitive exports before sharing.
- **Internal web endpoints:** Changes to ChatGPT's web API may occasionally affect fetching.

## Common Fixes

- **Panel or button is missing:** Make sure you are signed in at `https://chatgpt.com` and reload the tab.
- **Seeing HTTP 429 retries:** Wait while the adaptive limiter cools down, or pause and continue later from the saved checkpoint (**Unexported** filter + *Skip already exported*).
- **Single-chat tab warns about the URL:** *Active Chat* expects an open `/c/<id>` thread; switch to *Selective Bulk* if you are on the home screen.
- **401 / session expired:** Refresh `chatgpt.com` to renew the short-lived session token and run again.

<details>
<summary><strong>Local Build & Repository Layout</strong></summary>

Needs **Node.js 18+** (zero external packages required).

```bash
npm test       # Run 28 unit tests (node:test)
npm run build  # Emit dist/*.js, dist/*.user.js, and bookmarklet
```

```text
chatgpt-session-handoff/
├── .github/workflows/ci.yml
├── dist/
│   ├── chatgpt-session-handoff.js
│   ├── chatgpt-session-handoff.user.js
│   └── chatgpt-session-handoff.bookmarklet.txt
├── docs/
│   ├── GITHUB_REPO_GUIDE.md
│   ├── HANDOFF_CONTEXT.md
│   ├── UI_TEST_NOTES.md
│   └── screenshots/
├── scripts/
│   └── build.mjs
├── src/
│   ├── index.js
│   ├── core/          # api, branch, checkpoint, code-filter, context-optimizer, i18n, markdown, output-trim, rate-limiter, redactor, utils
│   ├── exporters/     # batch-zip, folder-stream
│   └── ui/            # modal-shadow, styles
├── tests/
│   └── core.test.mjs
└── upstream/          # Unmodified reference copy
```

See [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request.

</details>

## Attribution

Developed on top of [`@ocombe`'s ChatGPT Conversation Exporter gist](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5), retained unmodified inside [`upstream/`](upstream/). The upstream gist does not declare a license; see [`CREDITS.md`](CREDITS.md) for full references.

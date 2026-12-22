# ChatGPT Session Handoff

Continue long ChatGPT threads in a fresh session without burning context tokens, or back up hundreds of selected conversations straight from your browser without freezing the tab.

Everything runs inside your logged-in `chatgpt.com` tab—no external backend, no tracking, and no manual token hunting. Personal and workspace accounts (Business, Team, Enterprise, SSO) work the same way.

[![CI](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml/badge.svg)](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-v0.6.4-10a37f)
![Privacy](https://img.shields.io/badge/privacy-100%25_client--side-blue)

English | [Bahasa Indonesia](README.id.md)

**Client-side only · Zero telemetry · `@grant none`**

## Preview

| Active Chat (Handoff) — ID | Selective Bulk — ID |
|---|---|
| ![Active Chat Handoff (ID)](docs/screenshots/active-chat-id.png) | ![Selective Bulk (ID)](docs/screenshots/selective-bulk-id.png) |

| Active Chat + Preview — EN | Selective Bulk — EN |
|---|---|
| ![Active Chat Preview (EN)](docs/screenshots/active-chat-en-preview.png) | ![Selective Bulk (EN)](docs/screenshots/selective-bulk-en.png) |

*Captured from v0.6.3 on `chatgpt.com` (header branding and remaining EN labels were updated in v0.6.4).*

## Getting Started

### Userscript (Everyday Use)

1. Add **Tampermonkey** or **Violentmonkey** to your browser.
2. Open [**`chatgpt-session-handoff.user.js`**](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js) and click **Install** (updates automatically from GitHub).
3. Visit [chatgpt.com](https://chatgpt.com) and press **↓ Session Handoff** at the bottom-right corner whenever you need it.

### Quick Console Run (No Extension)

1. While signed in on [chatgpt.com](https://chatgpt.com), open your browser's JavaScript Console (`F12` → **Console**).
2. Paste [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) and hit **Enter** to bring up the panel immediately.

## Two Workflows, One Panel

- **Active Chat (Handoff)** — Grabs only the conversation thread you are currently viewing, lets you trim code blocks or long assistant replies with 1-click presets (*Balanced Handoff*, *Coding Debug*, *Ultra-Compact*), shows live token savings, and gives you **Copy Markdown**, a preview pane, or direct downloads (`<title>_<id>.md` and `<title>_<id>.json`).
- **Selective Bulk** — Loads Active and Archived conversation lists separately (or takes pasted `/c/<id>` URLs and raw IDs), lets you search and tick exactly what you want, and saves everything into:
  - `markdown/<title>_<id>.md` (filtered or full transcript)
  - `json/<title>_<id>.json` *(optional raw API snapshot)*
  
  Files are streamed straight to a folder on disk in Chromium browsers, or split into standalone archives (`chatgpt-export-part-01.zip`, `part-02.zip`, …) everywhere else.

## Designed Around Real Pain Points

- **No memory spikes or 100% ZIP freezes** — Direct folder writing keeps RAM flat on large archives; batch ZIP mode flushes and clears its buffer after every chunk and releases object URLs asynchronously.
- **Built for HTTP 429 limits** — An adaptive request limiter respects `Retry-After`, backs off with jitter, and pairs with **Pause / Resume / Cancel** controls plus a `localStorage` checkpoint so interrupted jobs pick up where they stopped.
- **Optional local redaction** — Before copying or saving Markdown, toggle masking for common API keys (OpenAI, Anthropic, GitHub, Google, AWS, Stripe, Slack), JWTs, Bearer tokens, `.env` secrets, and email addresses.
- **Clean, bilingual UI** — Lives inside an isolated Shadow DOM (preventing host CSS from hiding checkboxes or breaking selects) with an instant **`ID`/`EN`** switch in the header.
- **Idle-friendly launcher** — The floating button sits quietly until clicked; zero API calls fire on page load.

## Under the Hood

When triggered on `chatgpt.com`, the script reads your active session token directly from `/api/auth/session`, pulls conversation trees from `/backend-api/conversation/<id>`, and traces the live branch backward from `current_node` to `parent` so discarded edits and regenerations stay out of your handoff. Filtering, redaction, and packaging all happen in browser memory (or straight to your chosen local folder).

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

Needs **Node.js 18+** (no external packages required).

```bash
npm test       # Run unit tests (node:test)
npm run build  # Emit dist/*.js, dist/*.user.js, and bookmarklet
```

```text
chatgpt-session-handoff/
├── .github/workflows/ci.yml
├── dist/
│   ├── chatgpt-session-handoff.js
│   ├── chatgpt-session-handoff.user.js
│   └── chatgpt-session-handoff.bookmarklet.txt
├── docs/screenshots/
├── scripts/
│   └── build.mjs
├── src/
│   ├── index.js
│   ├── core/          # api, branch, checkpoint, code-filter, i18n, markdown, output-trim, rate-limiter, redactor, utils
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

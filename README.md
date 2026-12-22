# ChatGPT Session Handoff

**Token-saving context exporter for active ChatGPT sessions and crash-proof selective bulk backups.**

[![CI](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml/badge.svg)](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-v0.6.4-10a37f)
![Privacy](https://img.shields.io/badge/privacy-100%25_client--side-blue)

English | [Bahasa Indonesia](README.id.md)

**100% client-side · Zero telemetry · No external servers · `@grant none`**

## Screenshots

| Active Chat (Handoff) — ID | Selective Bulk — ID |
|---|---|
| ![Active Chat Handoff (ID)](docs/screenshots/active-chat-id.png) | ![Selective Bulk (ID)](docs/screenshots/selective-bulk-id.png) |

| Active Chat + Preview — EN | Selective Bulk — EN |
|---|---|
| ![Active Chat Preview (EN)](docs/screenshots/active-chat-en-preview.png) | ![Selective Bulk (EN)](docs/screenshots/selective-bulk-en.png) |

*Screenshots captured from running v0.6.3 on `chatgpt.com` (header branding and remaining EN labels were synced in v0.6.4).*

## Install (No DevTools Required)

### Userscript (Recommended)

1. Install **Tampermonkey** or **Violentmonkey** for your browser.
2. [**Install `chatgpt-session-handoff.user.js`**](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js) (automatic updates enabled via GitHub).
3. Open [chatgpt.com](https://chatgpt.com) and click the **↓ Session Handoff** button in the bottom-right corner.

### Browser Console (No Extension)

1. Open [chatgpt.com](https://chatgpt.com).
2. Press `F12` → **Console**.
3. Paste the contents of [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) and press **Enter**.

## Why This Tool?

Common browser exporters often fail when libraries grow past a few hundred conversations. **ChatGPT Session Handoff** is built around those exact pain points:

| Common Issue | How It Is Handled |
|---|---|
| **Browser crashes at 100% / growing batch ZIPs** | **Local Folder Streaming** writes files directly to disk (near-constant RAM). The **Fixed Batch ZIP** fallback clears its buffer after every batch (`part-01.zip`, `part-02.zip`, …) and delays `URL.revokeObjectURL`. |
| **HTTP 429 rate limits & all-or-nothing export** | **Selective Conversation Picker** (search, Active/Archived toggle, manual URL/ID paste), **Adaptive 429 Rate Limiter** (`Retry-After`, exponential backoff + jitter, Pause/Resume/Cancel), and `localStorage` **Resume Checkpoint**. |
| **Locked Chats missing from listings** | OpenAI hides PIN-protected Locked Chats from standard list/search APIs. Unlock the vault in your browser and paste the conversation URL or ID manually in the *Selective Bulk* tab. |

## Features

- **Active Session Handoff** — Exports only the active branch (`current_node → parent`), dropping abandoned edit/regenerate branches, with 1-click presets (*Balanced Handoff*, *Coding Debug*, *Ultra-Compact*), code-fence filtering, long-output trimming, live token-savings estimate, preview pane, Copy Markdown, `.md`, and `.json`.
- **Selective Bulk Exporter** — Load Active and Archived conversations separately, filter by title or ID, track completed sessions with a persistent checkpoint, and pause/resume/cancel at any time.
- **Optional Secret & Email Redactor** — Locally masks common API keys (OpenAI, Anthropic, GitHub, Google, AWS, Stripe, Slack), JWTs, Bearer tokens, `.env` secrets, and email addresses before copying or exporting Markdown.
- **Shadow DOM UI + `ID`/`EN` Toggle** — Isolated from page CSS so checkboxes and dropdowns render cleanly, with an instant Indonesian/English language switch in the header.
- **Zero Background Overhead** — The floating launcher makes zero network requests until you click it.

## Browser Support

| Feature | Chrome / Edge / Brave | Firefox / Safari |
|---|---|---|
| Active Session Handoff (`.md`, `.json`, Copy) | Supported | Supported |
| Selective Bulk + Fixed Batch ZIP | Supported | Supported |
| Local Folder Streaming (File System Access API) | Supported | Uses Fixed Batch ZIP fallback |

## Known Limitations

- **Locked Chats:** PIN-protected chats are excluded from standard list/search endpoints; use manual URL/ID paste after unlocking them in your browser.
- **Secret Redactor:** Pattern-based regex masking is best-effort. Always review exported content before sharing publicly.
- **Web Endpoints:** Relies on ChatGPT's internal `/backend-api/` responses, which may change over time.

<details>
<summary><strong>Development, Testing & Project Structure</strong></summary>

Requires **Node.js 18+** with zero external npm dependencies.

```bash
npm test       # Run unit tests (node:test)
npm run build  # Build dist/*.js, dist/*.user.js, and bookmarklet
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
└── upstream/          # Unmodified original reference
```

See [`CONTRIBUTING.md`](CONTRIBUTING.md) if you plan to open a pull request.

</details>

## Credits

Built on top of [`@ocombe`'s ChatGPT Conversation Exporter gist](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5) (kept unmodified in [`upstream/`](upstream/)). The upstream gist does not specify a license; see [`CREDITS.md`](CREDITS.md) for full attribution and community issue references.

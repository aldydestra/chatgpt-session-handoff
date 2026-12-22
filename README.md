# ChatGPT Session Handoff

**Token-saving context exporter for active ChatGPT sessions and crash-proof selective bulk backups** — packaged as a zero-dependency **Tampermonkey / Violentmonkey Userscript** and standalone browser console bundle.

Built on top of [`@ocombe`'s ChatGPT Conversation Exporter gist](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5) (preserved unmodified in [`upstream/`](upstream/)). See [`CREDITS.md`](CREDITS.md) for full attribution and license notes before publishing.

> **Bahasa Indonesia:** Tool browser untuk mengekspor 1 sesi aktif ChatGPT (hemat token untuk estafet ke sesi/AI lain) maupun banyak sesi pilihan sekaligus ke Markdown/JSON — lengkap dengan tombol melayang Userscript (tanpa DevTools), limiter adaptif HTTP 429, resume checkpoint, streaming folder lokal / batch ZIP anti-crash, sensor API key/token/email, dan toggle bahasa **`ID`/`EN`**.

## Why This Exists

Existing exporters and forks often run into three real-world pain points. Here is how **ChatGPT Session Handoff** addresses them:

| Problem | How This Repo Handles It |
|---|---|
| **Browser crashes at 100% / growing batch ZIPs** | **File System Access API** streams files straight to disk (near-constant RAM), plus a **Fixed Batch ZIP** fallback that resets its buffer between batches (`part-01.zip`, `part-02.zip`, …) and delays `URL.revokeObjectURL`. |
| **HTTP 429 rate limits & all-or-nothing export** | **Selective Conversation Picker** (search, Active/Archived toggle, manual ID paste), **Adaptive 429 Rate Limiter** (`Retry-After`, exponential backoff + jitter, Pause/Resume/Abort), and `localStorage` **Resume Checkpoint**. |
| **Locked Chats missing from listings** | OpenAI isolates PIN-protected Locked Chats from standard list/search APIs. This tool documents that limitation clearly and provides a **manual URL/ID paste** workaround once the vault is unlocked in your browser. |

## Features

- **Userscript Floating Launcher (`@grant none`):** Adds a lightweight `↓ Session Handoff` pill button in the bottom-right corner of `chatgpt.com` inside its own Shadow DOM. Zero network requests until clicked.
- **Tab 1 — Active Session Handoff:**
  - Exports only the active branch (`current_node -> parent`), skipping abandoned edit/regenerate branches.
  - 1-click presets: *Balanced Handoff*, *Coding Debug*, and *Ultra-Compact*.
  - Code-fence filter (`keep`, `recent`, `truncate`, `strip`) and long-output trimmer (`head_tail`, `head`, `drop`) with User prompt protection.
  - Live token-savings estimate, preview pane, Copy Markdown, `.md`, and `.json` download.
- **Tab 2 — Selective Bulk Exporter:**
  - Load **Active** and **Archived** (`is_archived=true`) conversation lists separately, filter by title/ID, or paste URLs/IDs manually.
  - Adaptive HTTP 429 limiter with Pause / Resume / Cancel controls.
  - Persistent `localStorage` checkpoint to skip already-exported sessions after an interruption.
  - Choose between **Local Folder Streaming** (Chromium) or **Fixed Batch ZIP**.
- **Optional Secret & Email Redactor (`src/core/redactor.js`):** Locally masks common API keys (OpenAI, Anthropic, GitHub, Google, AWS, Stripe, Slack), JWTs, Bearer tokens, `.env` secrets, and email addresses before copying or exporting Markdown.
- **Bilingual UI (`ID`/`EN`):** Instant language toggle in the modal header (persisted in `localStorage`) that also updates Markdown handoff headers.
- **Shadow DOM Isolation:** Prevents `chatgpt.com` styles/resets from hiding checkboxes or breaking dropdowns.

## Quick Start

### Option 1 — Userscript (Recommended, No DevTools)

1. Install **Tampermonkey** or **Violentmonkey** in Chrome, Edge, Firefox, or Brave.
2. Open [`dist/chatgpt-session-handoff.user.js`](dist/chatgpt-session-handoff.user.js) (click **Raw** on GitHub) and press **Install**.
3. Open `https://chatgpt.com` and click the **↓ Session Handoff** button at the bottom-right corner.

> **Maintainer note:** Once pushed to GitHub, update `@namespace` in `scripts/build.mjs` to your repo URL and optionally add `@updateURL` / `@downloadURL` pointing to the raw file for automatic updates.

### Option 2 — Browser Console (No Extension Required)

1. Open `https://chatgpt.com` (open a specific chat if using *Active Session*).
2. Open DevTools (`F12`) → **Console**.
3. Paste the contents of [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) and press **Enter**.

## Development & Testing (Node.js 18+)

Zero external npm dependencies are required.

```bash
npm test       # Run unit tests (node:test)
npm run build  # Build dist/*.js, dist/*.user.js, and bookmarklet
```

## Project Structure

```text
chatgpt-session-handoff/
├── .github/workflows/ci.yml
├── .gitignore
├── CHANGELOG.md
├── CONTRIBUTING.md
├── CREDITS.md
├── README.md
├── package.json
├── scripts/
│   └── build.mjs
├── src/
│   ├── index.js
│   ├── core/
│   │   ├── api.js
│   │   ├── branch.js
│   │   ├── checkpoint.js
│   │   ├── code-filter.js
│   │   ├── i18n.js
│   │   ├── markdown.js
│   │   ├── output-trim.js
│   │   ├── rate-limiter.js
│   │   ├── redactor.js
│   │   └── utils.js
│   ├── exporters/
│   │   ├── batch-zip.js
│   │   └── folder-stream.js
│   └── ui/
│       ├── modal-shadow.js
│       └── styles.js
├── dist/
│   ├── chatgpt-session-handoff.js
│   ├── chatgpt-session-handoff.user.js
│   └── chatgpt-session-handoff.bookmarklet.txt
├── tests/
│   └── core.test.mjs
├── upstream/                           # Unmodified original reference
└── docs/
```

## Known Limitations

- **Locked Chats:** PIN-protected chats are excluded from standard sidebar/list/search endpoints. Unlock the vault in your browser and paste the conversation URL/ID manually in *Selective Bulk* if needed.
- **Regex Redactor:** Masking is local and pattern-based (best-effort). Always review exported text before sharing publicly.
- **Unofficial Web Endpoints:** ChatGPT's internal `/backend-api/` responses may change over time.

## Credits & License Notice

Original foundation by **`@ocombe`**: [ChatGPT Conversation Exporter (Gist)](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5).
Because the license status of the upstream gist was **not verified**, do **not** apply a permissive license (such as MIT or Apache-2.0) claiming ownership over upstream code without checking or obtaining permission first. See [`CREDITS.md`](CREDITS.md) for full details.

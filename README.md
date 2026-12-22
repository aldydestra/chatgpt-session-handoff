# ChatGPT Session Handoff

Export your ChatGPT conversations directly from your browser as **Markdown + JSON** (single active session or selective bulk **ZIP / local folder**), with built-in **token-saving filters** for continuing long chats in a new session or another AI.

Runs directly on `chatgpt.com` (same-origin) — no Cloudflare blocks, no manual token copy-paste, and compatible with Personal, Business/Team, and Enterprise accounts (including SSO/Okta).

[![CI](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml/badge.svg)](https://github.com/aldydestra/chatgpt-session-handoff/actions/workflows/ci.yml)
![Version](https://img.shields.io/badge/version-v0.6.4-10a37f)
![Privacy](https://img.shields.io/badge/privacy-100%25_client--side-blue)

English | [Bahasa Indonesia](README.id.md)

**100% client-side · Zero telemetry · No external servers · `@grant none`**

## What's Exported

- **Markdown (`.md`)** — Clean, readable conversation transcript following the active branch (`current_node → parent`), ready to copy to clipboard, preview inline, or hand off to a new chat session.
- **JSON (`.json`)** — Raw conversation payload from the ChatGPT API (available in single-chat mode and optional in bulk mode).
- **Local Folder / Batch ZIP** — Export selected conversations directly to a folder on disk (Chromium) or as non-overlapping fixed-size ZIP parts (`part-01.zip`, `part-02.zip`, …).

*(Need the original script's HTML viewer and image/attachment downloads? The unmodified upstream script is preserved in [`upstream/chatgpt-exporter-original.js`](upstream/chatgpt-exporter-original.js).)*

## Screenshots

| Active Chat (Handoff) — ID | Selective Bulk — ID |
|---|---|
| ![Active Chat Handoff (ID)](docs/screenshots/active-chat-id.png) | ![Selective Bulk (ID)](docs/screenshots/selective-bulk-id.png) |

| Active Chat + Preview — EN | Selective Bulk — EN |
|---|---|
| ![Active Chat Preview (EN)](docs/screenshots/active-chat-en-preview.png) | ![Selective Bulk (EN)](docs/screenshots/selective-bulk-en.png) |

*Screenshots captured from running v0.6.3 on `chatgpt.com` (header branding and remaining EN labels were synced in v0.6.4).*

## Install

### Option 1: Userscript (Recommended, No DevTools)

1. Install **Tampermonkey** or **Violentmonkey** for your browser.
2. [**Install `chatgpt-session-handoff.user.js`**](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js) (automatic updates enabled via GitHub).
3. Open [chatgpt.com](https://chatgpt.com) and click the **↓ Session Handoff** button in the bottom-right corner.

### Option 2: Browser Console (No Extension)

1. Go to [chatgpt.com](https://chatgpt.com) and log in.
2. Open DevTools (`F12`, or `Cmd+Option+J` on macOS Chrome / `Cmd+Option+K` on Firefox) → **Console**.
3. Copy-paste the contents of [`dist/chatgpt-session-handoff.js`](dist/chatgpt-session-handoff.js) and press **Enter**.
4. The exporter modal opens immediately over the page.

## Output Structure

**Single Active Chat** downloads individual files directly:

```text
<conversation_title>_<short_id>.md
<conversation_title>_<short_id>.json
```

**Selective Bulk** writes the same folder layout whether using **Local Folder Streaming** or **Batch ZIP** (`chatgpt-export-part-01.zip`, `chatgpt-export-part-02.zip`, …):

```text
markdown/
  <conversation_title>_<short_id>.md
json/                                   # Optional raw API JSON
  <conversation_title>_<short_id>.json
```

## How It Works

1. **Same-origin authentication:** Runs inside the open `chatgpt.com` tab and automatically fetches a short-lived `accessToken` from `/api/auth/session` using your existing browser session.
2. **Active-branch & list fetching:**
   - *Active Chat* reads `/backend-api/conversation/<id>` and walks backward from `current_node → parent` so abandoned edit/regenerate branches are excluded.
   - *Selective Bulk* loads Active or Archived conversation lists (`is_archived=true`), accepts manually pasted URLs/IDs, and throttles requests with an adaptive HTTP 429 rate limiter (`Retry-After`, exponential backoff + jitter, Pause/Resume/Cancel).
3. **Token-saving & privacy pipeline:** Applies optional code-fence filtering (`keep`, `recent`, `truncate`, `strip`), long-output trimming (`head_tail`, `head`, `drop`), and local regex redaction for API keys, JWTs, Bearer tokens, `.env` secrets, and email addresses.
4. **Crash-proof saving:** Writes files one-by-one straight to disk via the File System Access API on Chromium, or flushes independent batch ZIPs with buffer resets after each batch so memory stays bounded. A `localStorage` checkpoint records completed IDs so interrupted runs can resume.

## Key Enhancements Over Standard Exporters

| Common Issue | How ChatGPT Session Handoff Handles It |
|---|---|
| **Browser crashes at 100% / growing batch ZIPs** | **Local Folder Streaming** writes files directly to disk (near-constant RAM). The **Fixed Batch ZIP** fallback clears its buffer after every batch (`part-01.zip`, `part-02.zip`, …) and delays `URL.revokeObjectURL`. |
| **HTTP 429 rate limits & all-or-nothing export** | **Selective Conversation Picker** (search, Active/Archived toggle, manual URL/ID paste), **Adaptive 429 Rate Limiter**, and `localStorage` **Resume Checkpoint**. |
| **Context limits when continuing a chat** | Active-branch extraction, 1-click presets (*Balanced Handoff*, *Coding Debug*, *Ultra-Compact*), code/output filters, and live token-savings estimate. |
| **Sensitive data in copied chats** | Optional local secret/token/email redactor masks common credentials before copying or exporting Markdown. |
| **UI broken by page CSS** | Rendered inside an isolated Shadow DOM with an instant **`ID`/`EN`** language toggle. |

## Browser Support

| Feature | Chrome / Edge / Brave | Firefox / Safari |
|---|---|---|
| Active Session Handoff (`.md`, `.json`, Copy) | Supported | Supported |
| Selective Bulk + Fixed Batch ZIP | Supported | Supported |
| Local Folder Streaming (File System Access API) | Supported | Uses Fixed Batch ZIP fallback |

## Troubleshooting

| Problem | Solution |
|---|---|
| **No button or modal appears** | Confirm you are logged in on `https://chatgpt.com` (not a different domain), then refresh the page. |
| **HTTP 429 (Too Many Requests)** | Let the adaptive limiter wait and retry automatically, or pause/cancel and resume later using the saved checkpoint. |
| **Export interrupted midway** | Re-open *Selective Bulk*, reload the list, click **Unexported**, and keep **Skip already exported chats from checkpoint** checked. |
| **Locked Chats missing from the list** | PIN-protected Locked Chats are excluded from standard list/search APIs. Unlock them in your browser and paste their `/c/<id>` URLs or IDs manually in *Selective Bulk*. |
| **Local Folder Streaming unavailable** | Non-Chromium browsers (Firefox/Safari) automatically fall back to **Batch ZIP (Fixed Anti-Leak)**. |
| **Session / token error (401)** | Your short-lived session token expired. Refresh `chatgpt.com` and run the exporter again. |
| **Not on a `/c/<id>` page** | *Active Chat* requires an open conversation URL. Switch to the **Selective Bulk** tab to load and export conversations from anywhere on `chatgpt.com`. |

## Known Limitations

- **Locked Chats:** PIN-protected chats are excluded from standard list/search endpoints; use manual URL/ID paste after unlocking them in your browser.
- **No media/HTML bundling in the modular UI:** Currently focuses on fast Markdown/JSON export and token-saving handoffs. For raw HTML viewer and image/file downloads, see [`upstream/chatgpt-exporter-original.js`](upstream/chatgpt-exporter-original.js).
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

Built on top of [`@ocombe`'s ChatGPT Conversation Exporter gist](https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5) (preserved unmodified in [`upstream/`](upstream/)). The upstream gist does not specify a license; see [`CREDITS.md`](CREDITS.md) for full attribution and community references.

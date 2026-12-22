# Credits & Attribution

## Upstream Source

- **Original Name:** ChatGPT Conversation Exporter
- **Author:** `@ocombe`
- **Source URL:** https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5
- **Unmodified Local Copy:** [`upstream/chatgpt-exporter-original.js`](upstream/chatgpt-exporter-original.js)

The original script by `@ocombe` provided the core foundation:
- Session authentication flow via `/api/auth/session` (`accessToken`)
- Conversation fetching via `/backend-api/conversation/<id>`
- Unicode citation marker stripping (`\u3010...\u3011`)
- In-browser dark-mode overlay modal concept
- Filename sanitization and `mapping` traversal baseline

## Community References

The following public forks and discussions helped identify the reliability issues addressed in this project (Locked Chats visibility, cumulative batch ZIP memory leaks, HTTP 429 throttling, and selective export):
- `https://github.com/thiscantbeserious/chatgpt-exporter`
- `https://gist.github.com/eileenthg/af15b92fcf73cf75fc9a6bbb14ff766e`
- `https://gist.github.com/Mohammad-Sherif/d761a638accb6f7b3cc91fdbacb631bf`

## Derivative Modifications

- Modular ES architecture (`src/core/`, `src/exporters/`, `src/ui/`) with zero-dependency build (`scripts/build.mjs`) and Node.js unit tests (`tests/core.test.mjs`)
- Shadow DOM UI isolation fixing hidden checkboxes and styled `<select>` controls on `chatgpt.com`
- Active-branch traversal (`current_node -> parent`), code-fence filtering (`keep`, `recent`, `truncate`, `strip`), long-output trimming (`head_tail`, `head`, `drop`), 1-click presets, and live token-savings estimation
- Selective Conversation Picker (Active / Archived / manual URL & ID paste for unlocked Locked Chats)
- Adaptive HTTP 429 Rate Limiter (`Retry-After`, exponential backoff + jitter, Pause/Resume/Abort) and `localStorage` Resume Checkpoint
- File System Access API disk streaming (`src/exporters/folder-stream.js`) and Fixed Batch ZIP with buffer reset (`src/exporters/batch-zip.js`)
- Optional local Secret/API-Key/Token/Email redactor (`src/core/redactor.js`) and bilingual `ID`/`EN` UI toggle (`src/core/i18n.js`)
- Tampermonkey/Violentmonkey Userscript launcher (`dist/chatgpt-session-handoff.user.js`) with a lazy Shadow DOM floating button (`@grant none`)

## Upstream License Status

The upstream Gist (`https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5`) does not include an explicit license file or license declaration. Attribution to `@ocombe` is preserved here and the original source remains unmodified in [`upstream/`](upstream/). No blanket license is claimed over upstream code.

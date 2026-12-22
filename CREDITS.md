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

## Community References & Issue Inspiration

The following public forks and discussions helped surface the real-world reliability issues addressed in this repository (Locked Chats visibility, cumulative batch ZIP memory leaks, HTTP 429 throttling, and selective export):
- `https://github.com/thiscantbeserious/chatgpt-exporter`
- `https://gist.github.com/eileenthg/af15b92fcf73cf75fc9a6bbb14ff766e`
- `https://gist.github.com/Mohammad-Sherif/d761a638accb6f7b3cc91fdbacb631bf`

## Derivative Modifications (`src/`, `scripts/`, `tests/`)

Key changes developed on top of the upstream foundation:
- Modular ES architecture (`src/core/`, `src/exporters/`, `src/ui/`) with zero-dependency build (`scripts/build.mjs`) and Node.js unit tests (`tests/core.test.mjs`)
- Shadow DOM UI isolation fixing hidden checkboxes and styled `<select>` controls on `chatgpt.com`
- Active-branch traversal (`current_node -> parent`), code-fence filtering (`keep`, `recent`, `truncate`, `strip`), long-output trimming (`head_tail`, `head`, `drop`), 1-click presets, and live token-savings estimation
- Selective Conversation Picker (Active / Archived / manual URL & ID paste for unlocked Locked Chats workaround)
- Adaptive HTTP 429 Rate Limiter (`Retry-After`, exponential backoff + jitter, Pause/Resume/Abort) and `localStorage` Resume Checkpoint
- Crash-proof exporters: File System Access API disk streaming (`src/exporters/folder-stream.js`) and Fixed Batch ZIP with buffer reset (`src/exporters/batch-zip.js`)
- Optional local Secret/API-Key/Token/Email redactor (`src/core/redactor.js`) and bilingual `ID`/`EN` UI toggle (`src/core/i18n.js`)
- Tampermonkey/Violentmonkey Userscript launcher (`dist/chatgpt-session-handoff.user.js`) with a lazy Shadow DOM floating button (`@grant none`)

## License Notice (Important Before Public Release)

The license status of the upstream Gist (`https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5`) was **not verified** when this repository was assembled.

1. Check the upstream Gist directly for any `LICENSE` file or explicit license statement in its description or comments.
2. **Do not** add a license (e.g., MIT or Apache-2.0) claiming to cover upstream code without explicit permission from `@ocombe`.
3. If no explicit upstream license is present, consider keeping the repository **Private** or requesting permission from `@ocombe` prior to public release.

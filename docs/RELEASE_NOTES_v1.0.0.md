# ChatGPT Session Handoff v1.0.0

First stable major release — zero-dependency ChatGPT session handoff & bulk exporter with proportional 5-tier compression, persistent settings, handoff templates, fence-safe multi-part chunking, Target Token Budget fitting, Standing Constraints in Status Card, superseded code deduplication, and hardened bookmarklet CI checks.

## What's New in v1.0.0

- **Target Token Budget (`Fit to Limit`)** — Choose `4K` / `8K` / `16K` / `32K` / `64K` / `100K` tokens to automatically fit handoffs under your target AI context limit.
- **Standing Constraints & Key Files in Status Card** — Preserves explicit rules (`do not modify`, `jangan ubah`, `zero-dependency`, etc.) and active file paths from earlier turns so they aren't lost to digest compression.
- **Superseded Code Block Detection** — Collapses earlier revisions of the same edited file/function across turns while keeping the latest version intact.
- **Sanitized Regression Fixture** — Locks branch tracing, GenUI/JSX/`{...}`/`sandbox:` cleanup, monotonic 5-tier sizing, redaction, and budget fitting permanently in `npm test`.

## Install / Update

- **Tampermonkey / Violentmonkey (recommended):** [Install / Update `chatgpt-session-handoff.user.js`](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js)
- **Console / Bookmarklet:** See `dist/chatgpt-session-handoff.js` and `dist/chatgpt-session-handoff.bookmarklet.txt` (syntax-verified in CI via `vm.Script`).

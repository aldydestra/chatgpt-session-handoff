# Contributing

Thanks for helping improve **ChatGPT Session Handoff**!

## Guidelines

1. **Do not modify `upstream/`.** The original script by `@ocombe` is kept untouched for attribution and reference.
2. **Keep zero runtime dependencies.** The project uses pure ES modules, built-in `node:test`, and `scripts/build.mjs`.
3. **Run checks before opening a PR:**
   ```bash
   npm test
   npm run build
   node --check dist/chatgpt-session-handoff.js
   node --check dist/chatgpt-session-handoff.user.js
   ```
4. **Update `dist/` outputs** in the same PR when modifying `src/`, `scripts/build.mjs`, or `package.json`, since Tampermonkey users install directly from `dist/chatgpt-session-handoff.user.js`.
5. **Never commit personal exports, session tokens, or API keys.**

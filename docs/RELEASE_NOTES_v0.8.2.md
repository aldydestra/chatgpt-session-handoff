# ChatGPT Session Handoff v0.8.2

Geometric ~2× 5-tier preset ladder, refined preset naming (`Full / Deep / Balanced / Compact / Brief`), descending Status Card version sorting, and sharpened 2× README screenshots.

## Highlights

- **Refined 5-Tier Preset Names & Proportional Ladder (~1.87×–2.34×):**
  - `Full` — raw archive without filters (`~59.6K` tok on 109-node reference chat)
  - `Deep` *(ex-Upper Balance)* — `36` recent full turns, all code kept (`~25.5K` tok, **2.34×** step)
  - `Balanced` — `18` recent full turns, all code kept (`~12.5K` tok, **2.04×** step)
  - `Compact` *(ex-Lower Balance)* — `8` recent full turns, last `2` code messages (`~6.7K` tok, **1.87×** step)
  - `Brief` *(ex-Ultra-Compact)* — `roleMode: "both"`, `4` recent full turns (`U:2, A:2`), `44` digested turns, latest code block (`~3.4K` tok, **1.97×** step, **94.3% saved**)
- **Status Card Version Ordering:** `buildPinnedStatusCard` now groups version tokens by prefix and sorts numeric segments descending from newest (e.g., `RC13.29 · RC13.28 · RC13.25 · RC13.24 · v1.0.0`).
- **Zero-Loss Cleanup Verified Live:** `0` GenUI/JSX leaks, `0` `{...}` leaks, `0` dead `sandbox:` links, and `0` glued words across all 4 optimized tiers on real Tampermonkey exports.
- **Updated Documentation & Screenshots:** `README.md` and `README.id.md` aligned to v0.8.2 with 4 sharpened 2× screenshots in `docs/screenshots/`.

## Install / Update

- **Tampermonkey / Violentmonkey:** [Install / Update `chatgpt-session-handoff.user.js`](https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js)
- Auto-update headers (`@updateURL` / `@downloadURL`) point directly to `main/dist/chatgpt-session-handoff.user.js`.

## Verification

- `npm test`: **28/28 PASS**
- `npm run build`: clean zero-dependency bundles (`dist/chatgpt-session-handoff.js`, `dist/chatgpt-session-handoff.user.js`, `dist/chatgpt-session-handoff.bookmarklet.txt`)
- `upstream/` SHA-256 unchanged from `@ocombe`'s original gist.

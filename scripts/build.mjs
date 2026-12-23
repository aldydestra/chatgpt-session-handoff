import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const VERSION = pkg.version;
const REPO_URL = "https://github.com/aldydestra/chatgpt-session-handoff";
const RAW_USERSCRIPT_URL =
  "https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js";

const MODULE_ORDER = [
  "src/core/utils.js",
  "src/core/settings.js",
  "src/core/i18n.js",
  "src/core/branch.js",
  "src/core/code-filter.js",
  "src/core/output-trim.js",
  "src/core/context-optimizer.js",
  "src/core/redactor.js",
  "src/core/markdown.js",
  "src/core/chunker.js",
  "src/core/budget.js",
  "src/core/rate-limiter.js",
  "src/core/checkpoint.js",
  "src/core/api.js",
  "src/exporters/batch-zip.js",
  "src/exporters/folder-stream.js",
  "src/ui/styles.js",
  "src/ui/modal-shadow.js",
  "src/index.js",
];

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/^\s*export\s+(async\s+)?(function|const|let|var|class)\s+/gm, "$1$2 ")
    .trim();
}

const banner = `// ── ChatGPT Session Handoff v${VERSION} (Context Exporter + Selective Bulk) ──
// Modular build: Two-Zone Handoff, GenUI/JSX Cleanup, 5-Tier Presets,
//                Simple/Advanced Shadow DOM UI, ID/EN Toggle, Redactor,
//                Selective Picker, Adaptive 429 Limiter, Resume Checkpoint,
//                File System Access API & Fixed Batch ZIP
// Repo: ${REPO_URL}
//
// Based on: ChatGPT Conversation Exporter by @ocombe
// Upstream Gist: https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5
// ───────────────────────────────────────────────────────────────────────────`;

const chunks = MODULE_ORDER.map((relPath) => {
  const fullPath = resolve(root, relPath);
  const raw = readFileSync(fullPath, "utf8");
  return `  // ── ${relPath} ──\n${stripModuleSyntax(raw)
    .split("\n")
    .map((line) => (line ? `  ${line}` : ""))
    .join("\n")}`;
});

// 1. Standalone Console Bundle (auto-runs immediately)
const bundle = `${banner}

(async () => {
${chunks.join("\n\n")}

  await runExporter();
})();
`;

// 2. Userscript (Tampermonkey / Violentmonkey) with lazy Shadow DOM floating button
const userscriptHeader = `// ==UserScript==
// @name         ChatGPT Session Handoff
// @namespace    ${REPO_URL}
// @version      ${VERSION}
// @description  Token-saving ChatGPT session handoff & context exporter (two-zone digest + full recent context, GenUI/JSX cleanup, 5-tier presets, Simple/Advanced UI, selective bulk picker, adaptive 429 rate limiter, resume checkpoint, disk streaming, fixed batch ZIP, redactor, ID/EN UI). Based on @ocombe's gist.
// @homepageURL  ${REPO_URL}
// @supportURL   ${REPO_URL}/issues
// @updateURL    ${RAW_USERSCRIPT_URL}
// @downloadURL  ${RAW_USERSCRIPT_URL}
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==`;

const userscriptLauncher = `
  // ── Userscript Floating Launcher (Shadow DOM, zero network on load) ──
  function mountUserscriptLauncher() {
    const FAB_HOST_ID = "cge-userscript-fab";
    if (document.getElementById(FAB_HOST_ID)) return;

    const host = document.createElement("div");
    host.id = FAB_HOST_ID;
    host.style.cssText =
      "position:fixed;right:20px;bottom:20px;z-index:2147483640;font-family:system-ui,-apple-system,sans-serif;";

    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = \`
      .cge-fab {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border: 1px solid rgba(255,255,255,0.16);
        border-radius: 999px;
        padding: 9px 14px;
        background: #10a37f;
        color: #ffffff;
        font-size: 13px;
        font-weight: 600;
        line-height: 1;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(0,0,0,0.28);
        transition: transform 0.12s ease, background 0.12s ease, opacity 0.12s ease;
        opacity: 0.92;
      }
      .cge-fab:hover {
        background: #0d8c6d;
        transform: translateY(-1px);
        opacity: 1;
      }
      .cge-fab:active {
        transform: translateY(0);
      }
    \`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cge-fab";
    btn.title = "Open / Close ChatGPT Session Handoff (v${VERSION})";
    btn.textContent = "↓ Session Handoff";

    btn.addEventListener("click", async () => {
      const existingModal = document.getElementById("cge-single-overlay");
      if (existingModal) {
        existingModal.remove();
        return;
      }
      btn.disabled = true;
      btn.style.opacity = "0.7";
      try {
        await runExporter();
      } finally {
        btn.disabled = false;
        btn.style.opacity = "0.92";
      }
    });

    shadow.appendChild(style);
    shadow.appendChild(btn);
    document.body.appendChild(host);
  }

  if (document.body) {
    mountUserscriptLauncher();
  } else {
    document.addEventListener("DOMContentLoaded", mountUserscriptLauncher, { once: true });
  }
`;

const userscript = `${userscriptHeader}

${banner}

(() => {
  "use strict";
${chunks.join("\n\n")}
${userscriptLauncher}
})();
`;

const distDir = resolve(root, "dist");
mkdirSync(distDir, { recursive: true });

const distFile = resolve(distDir, "chatgpt-session-handoff.js");
const userFile = resolve(distDir, "chatgpt-session-handoff.user.js");
const bmFile = resolve(distDir, "chatgpt-session-handoff.bookmarklet.txt");
writeFileSync(distFile, bundle, "utf8");
writeFileSync(userFile, userscript, "utf8");

function stripSafeCommentsForBookmarklet(code) {
  // Preserve newlines so inline regexes, template literals, and ASI remain 100% valid,
  // while removing full-line comments and known trailing inline comments safely.
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inBlockComment = false;
  let inLineComment = false;
  let escaped = false;

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const next = code[i + 1];

    if (inLineComment) {
      if (ch === "\n") {
        inLineComment = false;
        out += "\n";
      }
      continue;
    }

    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }

    if (inSingle) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === "'") inSingle = false;
      continue;
    }

    if (inDouble) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }

    if (inTemplate) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === "`") inTemplate = false;
      continue;
    }

    if (ch === "/" && next === "/") {
      // Avoid breaking regex literals like /\/\//g or URLs inside literals
      const prev = out.slice(-1);
      if (prev !== "\\" && prev !== ":") {
        inLineComment = true;
        i++;
        continue;
      }
    }

    if (ch === "/" && next === "*") {
      const prev = out.slice(-1);
      if (prev !== "\\") {
        inBlockComment = true;
        i++;
        continue;
      }
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === "`") inTemplate = true;
    out += ch;
  }

  return out
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

const bookmarkletBody = stripSafeCommentsForBookmarklet(bundle);
const bookmarklet = `javascript:${encodeURIComponent(bookmarkletBody)}`;
writeFileSync(bmFile, bookmarklet, "utf8");

console.log(`Built ${distFile} (${bundle.length} bytes)`);
console.log(`Built ${userFile} (${userscript.length} bytes)`);
console.log(`Built ${bmFile} (${bookmarklet.length} bytes)`);

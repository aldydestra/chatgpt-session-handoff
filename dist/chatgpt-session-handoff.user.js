// ==UserScript==
// @name         ChatGPT Session Handoff
// @namespace    https://github.com/aldydestra/chatgpt-session-handoff
// @version      0.6.4
// @description  Token-saving ChatGPT session handoff & context exporter (active branch, selective bulk picker, adaptive 429 rate limiter, resume checkpoint, disk streaming, fixed batch ZIP, secret redactor, ID/EN UI). Based on @ocombe's gist.
// @homepageURL  https://github.com/aldydestra/chatgpt-session-handoff
// @supportURL   https://github.com/aldydestra/chatgpt-session-handoff/issues
// @updateURL    https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js
// @downloadURL  https://raw.githubusercontent.com/aldydestra/chatgpt-session-handoff/main/dist/chatgpt-session-handoff.user.js
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==

// ── ChatGPT Session Handoff v0.6.4 (Context Exporter + Selective Bulk) ──
// Modular build: Shadow DOM UI, ID/EN Toggle, Secret/Email Redactor,
//                1-click Presets, Selective Picker, Adaptive 429 Limiter,
//                Resume Checkpoint, File System Access API & Fixed Batch ZIP
// Repo: https://github.com/aldydestra/chatgpt-session-handoff
//
// Based on: ChatGPT Conversation Exporter by @ocombe
// Upstream Gist: https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5
// ───────────────────────────────────────────────────────────────────────────

(() => {
  "use strict";
  // ── src/core/utils.js ──
  const PRESETS = {
    balanced: {
      id: "balanced",
      label: "Balanced Handoff",
      description: "2 pesan berkode terakhir + pangkas output >1.500 kar (65%/35%)",
      handoff: true,
      lastN: "",
      codeMode: "recent",
      codeRecent: 2,
      codeLines: 20,
      trimEnabled: true,
      trimChars: 1500,
      trimMode: "head_tail",
      trimAssistantOnly: true,
    },
    coding: {
      id: "coding",
      label: "Coding Debug",
      description: "Semua blok kode utuh + pangkas teks panjang >2.500 kar",
      handoff: true,
      lastN: "",
      codeMode: "keep",
      codeRecent: 2,
      codeLines: 20,
      trimEnabled: true,
      trimChars: 2500,
      trimMode: "head_tail",
      trimAssistantOnly: true,
    },
    compact: {
      id: "compact",
      label: "Ultra-Compact",
      description: "30 pesan terakhir, hapus semua kode, pangkas >800 kar",
      handoff: true,
      lastN: "30",
      codeMode: "strip",
      codeRecent: 0,
      codeLines: 15,
      trimEnabled: true,
      trimChars: 800,
      trimMode: "head",
      trimAssistantOnly: true,
    },
  };
  function stripCitations(str) {
    return String(str || "").replace(/\u3010[^\u3011]*\u3011/g, "");
  }
  function sanitizeFilename(name) {
    return (
      String(name || "")
        .replace(/[<>:"/\\|?*]/g, "_")
        .replace(/^[. ]+|[. ]+$/g, "")
        .slice(0, 80) || "untitled"
    );
  }
  function estimateTokens(text) {
    return Math.round(String(text || "").length / 4);
  }
  function formatNumber(num) {
    return Number(num || 0).toLocaleString("id-ID");
  }
  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  // ── src/core/i18n.js ──
  const LANG_STORAGE_KEY = "cge_ui_lang";
  const MESSAGES = {
    id: {
      appTitle: "ChatGPT Session Handoff",
      tabSingle: "Chat Aktif (Handoff)",
      tabBulk: "Selective Bulk",
      statusCheckingUrl: "Memeriksa URL percakapan...",
      statusFetchingToken: "Mengambil session token...",
      statusDownloadingConvo: (shortId) => `Mengunduh percakapan ${shortId}...`,
      statusNotChatUrl: "URL bukan halaman percakapan (/c/<id>). Gunakan tab Selective Bulk untuk memilih banyak chat sekaligus.",
      labelHandoff: "Sertakan instruksi pengantar konteks sesi baru",
      labelLastN: "Ambil N pesan terakhir:",
      placeholderAll: "Semua",
      sectionCode: "Filter Blok Kode",
      codeKeep: "Utuh (jangan ubah blok kode)",
      codeRecent: "Simpan hanya di N pesan terakhir berkode",
      codeTruncate: "Pangkas blok kode panjang (awal & akhir)",
      codeStrip: "Hapus semua blok kode (ganti placeholder)",
      labelCodeRecent: "Jumlah pesan terakhir berkode yang disimpan:",
      labelCodeLines: "Batas baris per blok kode:",
      sectionTrim: "Otomatis Pangkas / Hapus Output Panjang",
      labelTrimChars: "Batas panjang per pesan (karakter):",
      labelTrimMode: "Metode:",
      trimHeadTail: "Simpan awal & akhir (65% / 35%)",
      trimHead: "Simpan awal saja",
      trimDrop: "Hapus seluruh isi (placeholder)",
      labelTrimAssistantOnly: "Terapkan hanya ke pesan Assistant (lindungi prompt User)",
      labelRedact: "Sensor API Key, Token & Email (Redactor)",
      btnCopy: "Copy Markdown",
      btnCopied: "Tersalin!",
      btnDownloadMd: "Download .md",
      btnPreview: "Preview",
      btnClosePreview: "Tutup Preview",
      // Bulk tab
      bulkIdle: "Muat daftar percakapan atau tempel URL/ID manual di bawah.",
      bulkSection1: "1. Sumber Percakapan",
      btnLoadActive: "Muat Active",
      btnLoadArchived: "Muat Archived",
      btnResetCp: "Reset Checkpoint",
      lockedHint:
        "Catatan Locked Chats: percakapan yang dikunci PIN tidak muncul di listing API standar. Buka dulu di browser atau tempel URL/ID di bawah setelah vault dibuka.",
      manualPlaceholder: "Opsional: tempel URL (/c/...) atau ID percakapan (pisahkan baris baru atau koma)",
      btnAddManual: "Tambahkan ID Manual ke Daftar",
      bulkSection2: "2. Pilih Percakapan",
      searchPlaceholder: "Cari judul atau ID...",
      btnSelAll: "Semua",
      btnSelPending: "Belum Export",
      btnSelNone: "Kosong",
      bulkEmpty: "Belum ada daftar yang dimuat.",
      bulkNoMatch: "Tidak ada judul/ID yang cocok dengan pencarian.",
      bulkSection3: "3. Metode Export (Anti-Crash)",
      labelTarget: "Target penyimpanan:",
      targetFolderSupported: "Folder Lokal Streaming (Rekomendasi)",
      targetFolderUnsupported: "Folder Lokal Streaming (Tidak didukung browser ini)",
      targetZip: "Batch ZIP (Fixed Anti-Leak)",
      labelBatchSize: "Ukuran batch per file ZIP:",
      labelBulkFilter: "Terapkan filter Token-Saver & Redactor pada file .md",
      labelBulkJson: "Sertakan file .json asli",
      labelBulkSkipDone: "Lewati chat yang sudah selesai di checkpoint (Resume)",
      btnBulkStart: "Mulai Export Terpilih",
      btnPause: "Pause",
      btnResume: "Resume",
      btnCancel: "Batal",
      footerHeuristic: "Estimasi token memakai heuristik ~karakter / 4.",
      cpSummary: (done, fail) => `Checkpoint: ${done} selesai` + (fail ? ` · ${fail} gagal` : ""),
      bulkSelectedOf: (sel, total) => `${sel} dipilih dari ${total} percakapan`,
      statLine: (cnt, tot, chars, toks) => `${cnt}/${tot} pesan aktif · ${chars} karakter · ~${toks} token`,
      statSaved: (pct, rawToks) => ` (hemat ${pct}% dari ~${rawToks})`,
    },
    en: {
      appTitle: "ChatGPT Session Handoff",
      tabSingle: "Active Chat (Handoff)",
      tabBulk: "Selective Bulk",
      statusCheckingUrl: "Checking conversation URL...",
      statusFetchingToken: "Fetching session token...",
      statusDownloadingConvo: (shortId) => `Downloading conversation ${shortId}...`,
      statusNotChatUrl: "Not a conversation URL (/c/<id>). Use the Selective Bulk tab to export multiple chats.",
      labelHandoff: "Include new-session handoff instructions",
      labelLastN: "Keep last N messages:",
      placeholderAll: "All",
      sectionCode: "Code Block Filter",
      codeKeep: "Keep all code blocks intact",
      codeRecent: "Keep code only in last N code messages",
      codeTruncate: "Truncate long code blocks (head & tail)",
      codeStrip: "Strip all code blocks (placeholder)",
      labelCodeRecent: "Last code-containing messages to keep:",
      labelCodeLines: "Max lines per code block:",
      sectionTrim: "Auto-Trim / Drop Long Outputs",
      labelTrimChars: "Max length per message (chars):",
      labelTrimMode: "Method:",
      trimHeadTail: "Keep head & tail (65% / 35%)",
      trimHead: "Keep head only",
      trimDrop: "Drop entire body (placeholder)",
      labelTrimAssistantOnly: "Apply to Assistant messages only (protect User prompts)",
      labelRedact: "Redact API Keys, Tokens & Emails",
      btnCopy: "Copy Markdown",
      btnCopied: "Copied!",
      btnDownloadMd: "Download .md",
      btnPreview: "Preview",
      btnClosePreview: "Hide Preview",
      // Bulk tab
      bulkIdle: "Load your conversation list or paste manual URLs/IDs below.",
      bulkSection1: "1. Conversation Source",
      btnLoadActive: "Load Active",
      btnLoadArchived: "Load Archived",
      btnResetCp: "Reset Checkpoint",
      lockedHint:
        "Locked Chats note: PIN-locked chats do not appear in standard list APIs. Unlock them in the browser first or paste their URLs/IDs below.",
      manualPlaceholder: "Optional: paste /c/... URLs or conversation IDs (newline or comma separated)",
      btnAddManual: "Add Manual IDs to List",
      bulkSection2: "2. Select Conversations",
      searchPlaceholder: "Search title or ID...",
      btnSelAll: "All",
      btnSelPending: "Unexported",
      btnSelNone: "None",
      bulkEmpty: "No list loaded yet.",
      bulkNoMatch: "No title or ID matches your search.",
      bulkSection3: "3. Export Method (Crash-Proof)",
      labelTarget: "Output target:",
      targetFolderSupported: "Local Folder Streaming (Recommended)",
      targetFolderUnsupported: "Local Folder Streaming (Unsupported in this browser)",
      targetZip: "Batch ZIP (Fixed Anti-Leak)",
      labelBatchSize: "Batch size per ZIP file:",
      labelBulkFilter: "Apply active Token-Saver & Redactor filters to .md",
      labelBulkJson: "Include raw .json files",
      labelBulkSkipDone: "Skip already exported chats from checkpoint (Resume)",
      btnBulkStart: "Export Selected",
      btnPause: "Pause",
      btnResume: "Resume",
      btnCancel: "Cancel",
      footerHeuristic: "Token estimate uses a ~chars / 4 heuristic.",
      cpSummary: (done, fail) => `Checkpoint: ${done} done` + (fail ? ` · ${fail} failed` : ""),
      bulkSelectedOf: (sel, total) => `${sel} selected of ${total} conversations`,
      statLine: (cnt, tot, chars, toks) => `${cnt}/${tot} active msgs · ${chars} chars · ~${toks} tokens`,
      statSaved: (pct, rawToks) => ` (saved ${pct}% from ~${rawToks})`,
    },
  };
  function normalizeLang(lang) {
    return lang === "en" ? "en" : "id";
  }
  function getSavedLang() {
    try {
      if (typeof localStorage !== "undefined") {
        return normalizeLang(localStorage.getItem(LANG_STORAGE_KEY) || "id");
      }
    } catch {
      // ignore storage errors
    }
    return "id";
  }
  function saveLang(lang) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LANG_STORAGE_KEY, normalizeLang(lang));
      }
    } catch {
      // ignore storage errors
    }
  }
  function getDict(lang) {
    return MESSAGES[normalizeLang(lang)];
  }

  // ── src/core/branch.js ──
  function extractActiveMessages(data) {
    const mapping = data?.mapping || {};
    let nodeId = data?.current_node;
    if (!nodeId || !mapping[nodeId]) {
      nodeId = Object.keys(mapping).find((k) => (mapping[k]?.children || []).length === 0);
    }

    const chain = [];
    const visited = new Set();
    while (nodeId && mapping[nodeId] && !visited.has(nodeId)) {
      visited.add(nodeId);
      chain.push(mapping[nodeId]);
      nodeId = mapping[nodeId].parent;
    }
    chain.reverse();

    const messages = [];
    for (const node of chain) {
      const msg = node?.message;
      if (!msg?.content?.parts) continue;

      const role = msg.author?.role || "unknown";
      const contentType = msg.content?.content_type || "text";

      if (role === "system" || role === "tool") continue;
      if (role === "user" && contentType === "user_editable_context") continue;
      if (role === "assistant" && contentType !== "text") continue;
      if (role === "assistant" && msg.recipient && msg.recipient !== "all") continue;
      if (msg.metadata?.is_visually_hidden_from_conversation) continue;

      const textParts = [];
      for (const part of msg.content.parts) {
        if (typeof part === "string") {
          textParts.push(part);
        } else if (part?.content_type === "image_asset_pointer") {
          textParts.push("[Gambar terlampir]");
        } else if (typeof part?.text === "string") {
          textParts.push(part.text);
        }
      }

      if (msg.metadata?.attachments?.length) {
        for (const att of msg.metadata.attachments) {
          textParts.push(`[File terlampir: ${att.name || "attachment"}]`);
        }
      }

      const text = stripCitations(textParts.join("\n")).trim();
      if (!text) continue;

      messages.push({ role, text });
    }
    return messages;
  }

  // ── src/core/code-filter.js ──
  function splitSegments(text) {
    const lines = String(text || "").split("\n");
    const segments = [];
    let buffer = [];
    let inCode = false;
    let fenceChar = "";
    let fenceLen = 0;
    let openLine = "";
    let lang = "";

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!inCode) {
        const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
        if (m && !(m[1][0] === "`" && m[2].includes("`"))) {
          if (buffer.length) {
            segments.push({ type: "text", content: buffer.join("\n") });
            buffer = [];
          }
          inCode = true;
          fenceChar = m[1][0];
          fenceLen = m[1].length;
          openLine = line;
          lang = m[2].trim().split(/\s+/)[0] || "";
          buffer.push(line);
        } else {
          buffer.push(line);
        }
      } else {
        buffer.push(line);
        if (new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`).test(line)) {
          const codeLines = buffer.slice(1, -1);
          segments.push({
            type: "code",
            content: buffer.join("\n"),
            codeLines,
            openLine,
            closeLine: line,
            lang,
            lineCount: codeLines.length,
          });
          buffer = [];
          inCode = false;
          fenceChar = "";
          fenceLen = 0;
          openLine = "";
          lang = "";
        }
      }
    }

    if (buffer.length) {
      if (inCode) {
        const codeLines = buffer.slice(1);
        segments.push({
          type: "code",
          content: buffer.join("\n"),
          codeLines,
          openLine,
          closeLine: null,
          lang,
          lineCount: codeLines.length,
        });
      } else {
        segments.push({ type: "text", content: buffer.join("\n") });
      }
    }
    return segments;
  }
  function getUnclosedFence(str) {
    let openChar = null;
    let openLen = 0;
    for (const line of String(str || "").split("\n")) {
      if (!openChar) {
        const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
        if (m && !(m[1][0] === "`" && m[2].includes("`"))) {
          openChar = m[1][0];
          openLen = m[1].length;
        }
      } else if (new RegExp(`^ {0,3}${openChar}{${openLen},}\\s*$`).test(line)) {
        openChar = null;
        openLen = 0;
      }
    }
    return openChar ? openChar.repeat(openLen) : null;
  }
  function applyCodeFilter(segments, mode, opts = {}) {
    if (mode === "keep" || (mode === "recent" && opts.keepCodeInThisMsg)) {
      return { text: segments.map((s) => s.content).join("\n"), removed: 0, truncated: 0 };
    }

    let removed = 0;
    let truncated = 0;
    const out = segments.map((seg) => {
      if (seg.type !== "code") return seg.content;
      const langLabel = seg.lang ? ` ${seg.lang}` : "";

      if (mode === "strip" || mode === "recent") {
        removed++;
        return `[Blok kode${langLabel} — ${seg.lineCount} baris dihapus]`;
      }

      if (mode === "truncate") {
        const maxLines = opts.maxCodeLines ?? 20;
        if (seg.lineCount <= maxLines) return seg.content;
        const headCount = Math.max(1, Math.ceil(maxLines * 0.6));
        const tailCount = Math.max(1, Math.floor(maxLines * 0.4));
        if (headCount + tailCount >= seg.lineCount) return seg.content;

        truncated++;
        const omitted = seg.lineCount - headCount - tailCount;
        const keptHead = seg.codeLines.slice(0, headCount);
        const keptTail = seg.codeLines.slice(-tailCount);
        const closeFence = seg.closeLine || seg.openLine.match(/^ {0,3}(`{3,}|~{3,})/)[1];
        return [
          seg.openLine,
          ...keptHead,
          `... (${omitted} baris kode dipotong) ...`,
          ...keptTail,
          closeFence,
        ].join("\n");
      }

      return seg.content;
    });

    return { text: out.join("\n"), removed, truncated };
  }

  // ── src/core/output-trim.js ──
  function findBreakBefore(str, idx) {
    const minIdx = Math.floor(idx * 0.75);
    const nl = str.lastIndexOf("\n", idx);
    if (nl >= minIdx) return nl;
    const sp = str.lastIndexOf(" ", idx);
    if (sp >= minIdx) return sp;
    return idx;
  }
  function findBreakAfter(str, idx) {
    const maxIdx = Math.min(str.length, idx + Math.floor((str.length - idx) * 0.25));
    const nl = str.indexOf("\n", idx);
    if (nl !== -1 && nl <= maxIdx) return nl + 1;
    const sp = str.indexOf(" ", idx);
    if (sp !== -1 && sp <= maxIdx) return sp + 1;
    return idx;
  }
  function applyLongOutputFilter(text, mode, maxChars) {
    const src = String(text || "");
    if (src.length <= maxChars) return { text: src, trimmed: false };

    if (mode === "drop") {
      return {
        text: `[Output panjang dihapus — ${formatNumber(src.length)} karakter]`,
        trimmed: true,
      };
    }

    if (mode === "head") {
      const cut = findBreakBefore(src, maxChars);
      let head = src.slice(0, cut).trimEnd();
      const removed = src.length - head.length;
      if (removed <= 0) return { text: src, trimmed: false };
      const openFence = getUnclosedFence(head);
      if (openFence) head += `\n${openFence}`;
      return {
        text: `${head}\n\n[... ${formatNumber(removed)} karakter dipotong ...]`,
        trimmed: true,
      };
    }

    // Default: head_tail (65% awal / 35% akhir)
    const headBudget = Math.floor(maxChars * 0.65);
    const tailBudget = Math.max(50, maxChars - headBudget);
    const headEnd = findBreakBefore(src, headBudget);
    const rawTailStart = src.length - tailBudget;
    if (rawTailStart <= headEnd) return { text: src, trimmed: false };

    let tailStart = findBreakAfter(src, rawTailStart);
    if (tailStart <= headEnd) tailStart = rawTailStart;

    let head = src.slice(0, headEnd).trimEnd();
    let tail = src.slice(tailStart).trimStart();
    const removed = src.length - head.length - tail.length;
    if (removed <= 0) return { text: src, trimmed: false };

    const openHead = getUnclosedFence(head);
    if (openHead) head += `\n${openHead}`;
    const openBeforeTail = getUnclosedFence(src.slice(0, tailStart));
    if (openBeforeTail) tail = `${openBeforeTail}\n${tail}`;

    return {
      text: `${head}\n\n[... ${formatNumber(removed)} karakter di tengah dipotong ...]\n\n${tail}`,
      trimmed: true,
    };
  }

  // ── src/core/redactor.js ──
  const REDACTION_RULES = [
    {
      bucket: "apiKeys",
      label: "[REDACTED_API_KEY]",
      // OpenAI, Anthropic, GitHub, Google API, AWS Access Key, Stripe, Slack
      pattern:
        /\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|AIza[0-9A-Za-z_-]{30,}|AKIA[0-9A-Z]{16}|xox[baprs]-[0-9A-Za-z-]{10,}|(?:pk|sk)_(?:live|test)_[0-9A-Za-z]{20,})\b/g,
    },
    {
      bucket: "tokens",
      label: "[REDACTED_JWT]",
      pattern: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    },
    {
      bucket: "tokens",
      label: "Bearer [REDACTED_TOKEN]",
      pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}\b/gi,
    },
    {
      bucket: "envSecrets",
      pattern:
        /\b((?:[A-Z0-9_]*?(?:API_KEY|SECRET|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_KEY|PASSWORD|CLIENT_SECRET))\s*[:=]\s*["']?)([^\s"'`,;]{8,})(["']?)/gi,
      replacer: (_m, prefix, _secret, suffix) => `${prefix}[REDACTED_SECRET]${suffix}`,
    },
    {
      bucket: "emails",
      label: "[REDACTED_EMAIL]",
      pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    },
  ];
  function redactSensitiveText(text, options = {}) {
    const src = String(text || "");
    if (!options.enabled) {
      return {
        text: src,
        count: 0,
        counts: { apiKeys: 0, tokens: 0, envSecrets: 0, emails: 0 },
      };
    }

    const redactEmails = options.redactEmails !== false;
    const redactSecrets = options.redactSecrets !== false;

    const counts = { apiKeys: 0, tokens: 0, envSecrets: 0, emails: 0 };
    let out = src;

    for (const rule of REDACTION_RULES) {
      if (rule.bucket === "emails" && !redactEmails) continue;
      if (rule.bucket !== "emails" && !redactSecrets) continue;

      out = out.replace(rule.pattern, (...args) => {
        counts[rule.bucket]++;
        if (rule.replacer) return rule.replacer(...args);
        return rule.label;
      });
    }

    const count = counts.apiKeys + counts.tokens + counts.envSecrets + counts.emails;
    return { text: out, count, counts };
  }

  // ── src/core/markdown.js ──
  function buildMarkdown(meta, allMessages, options, applyFilters = true) {
    const title = meta?.title || "Untitled";
    const dateStr = meta?.dateStr || "-";
    const isEn = options?.lang === "en";

    const keepLast = parseInt(options?.lastN, 10);
    const selected = keepLast > 0 ? allMessages.slice(-keepLast) : allMessages;
    const isTruncatedCount = keepLast > 0 && keepLast < allMessages.length;

    const codeMode = applyFilters ? options?.codeMode || "keep" : "keep";
    const rawRecentVal = parseInt(options?.codeRecent, 10);
    const keepRecentCode = Number.isNaN(rawRecentVal) ? 2 : Math.max(0, rawRecentVal);
    const rawLinesVal = parseInt(options?.codeLines, 10);
    const maxCodeLines = Number.isNaN(rawLinesVal) ? 20 : Math.max(2, rawLinesVal);

    const trimEnabled = applyFilters && Boolean(options?.trimEnabled);
    const rawCharsVal = parseInt(options?.trimChars, 10);
    const trimMaxChars = Number.isNaN(rawCharsVal) ? 1500 : Math.max(100, rawCharsVal);
    const trimMode = options?.trimMode || "head_tail";
    const trimAssistantOnly = Boolean(options?.trimAssistantOnly);
    const redactEnabled = applyFilters && Boolean(options?.redactEnabled);

    const parsed = selected.map((m) => ({ ...m, segments: splitSegments(m.text) }));
    const codeMsgIndices = [];
    parsed.forEach((m, idx) => {
      if (m.segments.some((s) => s.type === "code")) codeMsgIndices.push(idx);
    });
    const keepCodeSet =
      codeMode === "recent"
        ? new Set(keepRecentCode > 0 ? codeMsgIndices.slice(-keepRecentCode) : [])
        : null;

    let removedCode = 0;
    let truncatedCode = 0;
    let trimmedMsgs = 0;
    let redactedCount = 0;

    const processedMessages = parsed.map((m, idx) => {
      const cf = applyCodeFilter(m.segments, codeMode, {
        keepCodeInThisMsg: keepCodeSet ? keepCodeSet.has(idx) : false,
        maxCodeLines,
      });
      removedCode += cf.removed;
      truncatedCode += cf.truncated;

      let finalText = cf.text;
      if (trimEnabled && (!trimAssistantOnly || m.role === "assistant")) {
        const tf = applyLongOutputFilter(finalText, trimMode, trimMaxChars);
        finalText = tf.text;
        if (tf.trimmed) trimmedMsgs++;
      }

      if (redactEnabled) {
        const rd = redactSensitiveText(finalText, { enabled: true });
        finalText = rd.text;
        redactedCount += rd.count;
      }

      return { role: m.role, text: finalText };
    });

    const filterNotes = [];
    if (removedCode) {
      filterNotes.push(isEn ? `${removedCode} code blocks removed` : `${removedCode} blok kode dihapus`);
    }
    if (truncatedCode) {
      filterNotes.push(isEn ? `${truncatedCode} code blocks truncated` : `${truncatedCode} blok kode dipangkas`);
    }
    if (trimmedMsgs) {
      filterNotes.push(isEn ? `${trimmedMsgs} long messages trimmed` : `${trimmedMsgs} pesan panjang dipotong`);
    }
    if (redactedCount) {
      filterNotes.push(isEn ? `${redactedCount} secrets/emails redacted` : `${redactedCount} secret/email disensor`);
    }

    const handoff = options?.handoff
      ? isEn
        ? [
            "Below is the previous conversation history being continued in a new session due to a context limit.",
            "Use it as primary context. Do not repeat the whole transcript—briefly confirm you understand, then continue with the next instruction.",
            ...(filterNotes.length
              ? ["Note: some code blocks, long outputs, or sensitive tokens were intentionally filtered/redacted."]
              : []),
            "",
            "---",
            "",
          ].join("\n")
        : [
            "Berikut adalah riwayat percakapan sebelumnya yang dilanjutkan ke sesi baru karena batas limit tercapai.",
            "Gunakan isi di bawah sebagai konteks utama. Jangan mengulang seluruh isi—konfirmasi singkat bahwa konteks sudah dipahami, lalu lanjutkan sesuai instruksi berikutnya.",
            ...(filterNotes.length
              ? ["Catatan: sebagian blok kode, output panjang, atau data sensitif telah disaring/disensor sengaja demi menghemat token & menjaga privasi."]
              : []),
            "",
            "---",
            "",
          ].join("\n")
      : "";

    const header = [
      `# ${title}`,
      "",
      isEn ? `- **Started:** ${dateStr}` : `- **Tanggal mulai:** ${dateStr}`,
      isEn
        ? `- **Messages exported:** ${selected.length}${isTruncatedCount ? ` (of ${allMessages.length} total)` : ""}`
        : `- **Pesan diekspor:** ${selected.length}${isTruncatedCount ? ` (dari total ${allMessages.length} pesan)` : ""}`,
      ...(filterNotes.length
        ? [isEn ? `- **Active filters:** ${filterNotes.join(", ")}` : `- **Filter aktif:** ${filterNotes.join(", ")}`]
        : []),
      "",
      "---",
      "",
    ].join("\n");

    const body = processedMessages
      .map((m) => `### ${m.role === "user" ? "User" : "Assistant"}\n\n${m.text}`)
      .join("\n\n---\n\n");

    const md = handoff + header + body;
    return {
      md,
      count: selected.length,
      total: allMessages.length,
      removedCode,
      truncatedCode,
      trimmedMsgs,
      redactedCount,
      estTokens: estimateTokens(md),
    };
  }

  // ── src/core/rate-limiter.js ──
  function parseRetryAfterMs(headerValue, nowMs = Date.now()) {
    if (headerValue == null) return null;
    const raw = String(headerValue).trim();
    if (!raw) return null;

    // Numeric seconds format (e.g. "5" or "12.5")
    if (/^\d+(\.\d+)?$/.test(raw)) {
      const secs = parseFloat(raw);
      return Number.isFinite(secs) && secs >= 0 ? Math.round(secs * 1000) : null;
    }

    // HTTP-date format
    const parsedDate = Date.parse(raw);
    if (!Number.isNaN(parsedDate)) {
      return Math.max(0, parsedDate - nowMs);
    }
    return null;
  }
  function computeBackoffMs(attempt, opts = {}) {
    const baseDelayMs = opts.baseDelayMs ?? 1200;
    const maxDelayMs = opts.maxDelayMs ?? 60000;
    const retryAfterMs = opts.retryAfterMs ?? null;
    const jitterRatio = opts.jitterRatio ?? 0.2;
    const rand = opts.randomFn ? opts.randomFn() : Math.random();

    if (retryAfterMs != null && retryAfterMs >= 0) {
      const jitter = Math.round(retryAfterMs * jitterRatio * rand);
      return Math.min(maxDelayMs, retryAfterMs + jitter);
    }

    const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.max(0, attempt)));
    const jitter = Math.round(exp * jitterRatio * rand);
    return Math.min(maxDelayMs, exp + jitter);
  }

  const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function createRateLimitedFetcher(options = {}) {
    const fetchImpl = options.fetchImpl || ((url, init) => fetch(url, init));
    const sleepImpl = options.sleepImpl || defaultSleep;
    let baseDelayMs = options.baseDelayMs ?? 650;
    const minDelayMs = options.minDelayMs ?? 500;
    const maxBaseDelayMs = options.maxBaseDelayMs ?? 6000;
    const maxRetries = options.maxRetries ?? 6;
    const maxDelayMs = options.maxDelayMs ?? 60000;
    const onRetry = options.onRetry || (() => {});
    const onWaitIfPaused = options.onWaitIfPaused || (async () => {});
    const randomFn = options.randomFn;

    let consecutiveOk = 0;

    async function request(url, init = {}, signal = null) {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        await onWaitIfPaused();
        if (signal?.aborted) {
          throw new Error("Dibatalkan oleh pengguna");
        }

        let resp;
        try {
          resp = await fetchImpl(url, signal ? { ...init, signal } : init);
        } catch (err) {
          if (signal?.aborted || err?.name === "AbortError") {
            throw new Error("Dibatalkan oleh pengguna");
          }
          if (attempt >= maxRetries) throw err;
          const waitMs = computeBackoffMs(attempt, {
            baseDelayMs,
            maxDelayMs,
            randomFn,
          });
          onRetry({ url, attempt: attempt + 1, maxRetries, status: 0, waitMs, reason: err.message });
          await sleepImpl(waitMs);
          continue;
        }

        if (resp.ok) {
          consecutiveOk++;
          if (consecutiveOk >= 8 && baseDelayMs > minDelayMs) {
            baseDelayMs = Math.max(minDelayMs, Math.round(baseDelayMs * 0.85));
            consecutiveOk = 0;
          }
          return resp;
        }

        const retryable = resp.status === 429 || resp.status === 502 || resp.status === 503 || resp.status === 504;
        if (!retryable || attempt >= maxRetries) {
          return resp;
        }

        consecutiveOk = 0;
        if (resp.status === 429) {
          baseDelayMs = Math.min(maxBaseDelayMs, Math.round(baseDelayMs * 1.6));
        }

        const retryAfterHeader = resp.headers?.get ? resp.headers.get("retry-after") : null;
        const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
        const waitMs = computeBackoffMs(attempt, {
          baseDelayMs,
          maxDelayMs,
          retryAfterMs,
          randomFn,
        });
        onRetry({
          url,
          attempt: attempt + 1,
          maxRetries,
          status: resp.status,
          waitMs,
          reason: resp.status === 429 ? "HTTP 429 (Rate limit)" : `HTTP ${resp.status}`,
        });
        await sleepImpl(waitMs);
      }
      throw new Error("Gagal setelah batas maksimum percobaan ulang");
    }

    return {
      request,
      getCurrentDelayMs: () => baseDelayMs,
    };
  }

  // ── src/core/checkpoint.js ──
  const DEFAULT_CHECKPOINT_KEY = "cge_bulk_checkpoint_v1";

  function createMemoryStorage() {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
    };
  }
  function createCheckpointStore(options = {}) {
    const key = options.key || DEFAULT_CHECKPOINT_KEY;
    const storage =
      options.storage ||
      (typeof localStorage !== "undefined" ? localStorage : createMemoryStorage());

    let state = load();

    function load() {
      try {
        const raw = storage.getItem(key);
        if (!raw) return { exportedIds: [], failedItems: [], updatedAt: null };
        const parsed = JSON.parse(raw);
        return {
          exportedIds: Array.isArray(parsed.exportedIds) ? parsed.exportedIds : [],
          failedItems: Array.isArray(parsed.failedItems) ? parsed.failedItems : [],
          updatedAt: parsed.updatedAt || null,
        };
      } catch {
        return { exportedIds: [], failedItems: [], updatedAt: null };
      }
    }

    function save() {
      state.updatedAt = new Date().toISOString();
      try {
        storage.setItem(key, JSON.stringify(state));
      } catch {
        // Abaikan quota error agar proses export tetap berjalan
      }
    }

    const exportedSet = new Set(state.exportedIds);

    return {
      isExported: (id) => exportedSet.has(id),
      markExported(id) {
        if (!exportedSet.has(id)) {
          exportedSet.add(id);
          state.exportedIds.push(id);
        }
        state.failedItems = state.failedItems.filter((f) => f.id !== id);
        save();
      },
      markFailed(id, title, error) {
        state.failedItems = state.failedItems.filter((f) => f.id !== id);
        state.failedItems.push({
          id,
          title: title || "Untitled",
          error: String(error || "Unknown error"),
          at: new Date().toISOString(),
        });
        save();
      },
      getPending(items, skipExported = true) {
        if (!skipExported) return items.slice();
        return items.filter((item) => !exportedSet.has(item.id));
      },
      getSummary() {
        return {
          exportedCount: exportedSet.size,
          failedCount: state.failedItems.length,
          failedItems: state.failedItems.slice(),
          updatedAt: state.updatedAt,
        };
      },
      clear() {
        exportedSet.clear();
        state = { exportedIds: [], failedItems: [], updatedAt: null };
        try {
          storage.removeItem(key);
        } catch {
          // noop
        }
      },
    };
  }

  // ── src/core/api.js ──
  const API_BASE = "/backend-api";
  function parseConversationId(pathname) {
    const m = String(pathname || "").match(/\/c\/([0-9a-f-]{8,})/i);
    return m ? m[1] : null;
  }
  function parseManualIds(rawText) {
    const seen = new Set();
    const ids = [];
    const tokens = String(rawText || "").split(/[\s,;]+/);
    for (const tok of tokens) {
      const trimmed = tok.trim();
      if (!trimmed) continue;
      const urlMatch = trimmed.match(/\/c\/([0-9a-f-]{8,})/i);
      const idMatch = urlMatch || trimmed.match(/^([0-9a-f]{8}-[0-9a-f-]{20,}|[0-9a-f-]{8,})$/i);
      if (!idMatch) continue;
      const id = idMatch[1];
      if (!seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    return ids;
  }
  function createHeaders(deviceId = crypto.randomUUID()) {
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      "Oai-Device-Id": deviceId,
      "Oai-Language": "en-US",
    };
  }
  async function fetchSessionToken() {
    const resp = await fetch("/api/auth/session");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const session = await resp.json();
    if (!session?.accessToken) throw new Error("accessToken kosong");
    return session.accessToken;
  }
  async function fetchConversation(cid, token, headers, fetcher = null, signal = null) {
    const url = `${API_BASE}/conversation/${cid}`;
    const init = { headers: { ...headers, Authorization: `Bearer ${token}` } };
    const resp = fetcher ? await fetcher.request(url, init, signal) : await fetch(url, init);
    if (!resp.ok) {
      if (resp.status === 429) {
        throw new Error("HTTP 429 (rate limit). Tunggu sebentar lalu jalankan ulang.");
      }
      if (resp.status === 404) {
        throw new Error("HTTP 404 (percakapan tidak ditemukan atau sedang terkunci / locked).");
      }
      throw new Error(`HTTP ${resp.status}`);
    }
    return resp.json();
  }
  async function fetchConversationListPage({
    offset = 0,
    limit = 100,
    isArchived = false,
    token,
    headers,
    fetcher = null,
    signal = null,
  }) {
    const qs = `offset=${offset}&limit=${limit}${isArchived ? "&is_archived=true" : ""}`;
    const url = `${API_BASE}/conversations?${qs}`;
    const init = { headers: { ...headers, Authorization: `Bearer ${token}` } };
    const resp = fetcher ? await fetcher.request(url, init, signal) : await fetch(url, init);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return resp.json();
  }
  async function fetchAllConversationMeta({
    isArchived = false,
    pageSize = 100,
    token,
    headers,
    fetcher,
    signal = null,
    sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)),
    onProgress = () => {},
  }) {
    const items = [];
    let offset = 0;

    while (true) {
      if (signal?.aborted) throw new Error("Dibatalkan oleh pengguna");
      const data = await fetchConversationListPage({
        offset,
        limit: pageSize,
        isArchived,
        token,
        headers,
        fetcher,
        signal,
      });
      const pageItems = Array.isArray(data?.items) ? data.items : [];
      if (!pageItems.length) break;

      for (const item of pageItems) {
        items.push({
          id: item.id,
          title: item.title || "Untitled",
          updateTime: item.update_time || item.create_time || null,
          isArchived: Boolean(isArchived || item.is_archived),
        });
      }

      const total = Number(data?.total) || items.length;
      onProgress({ loaded: items.length, total });

      offset += pageSize;
      if (offset >= total) break;
      await sleepFn(fetcher ? fetcher.getCurrentDelayMs() : 500);
    }

    return items;
  }

  // ── src/exporters/batch-zip.js ──
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c;
    }
    return table;
  })();
  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }
  function buildZipBlob(entries) {
    const te = new TextEncoder();
    const parts = [];
    const cdParts = [];
    let offset = 0;

    for (const entry of entries) {
      const pathBytes = te.encode(entry.path);
      const dataBytes = typeof entry.data === "string" ? te.encode(entry.data) : entry.data;
      const crc = crc32(dataBytes);

      // Local file header (30 bytes)
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(8, 0, true); // store (tanpa kompresi berat di main thread)
      lh.setUint32(14, crc, true);
      lh.setUint32(18, dataBytes.length, true);
      lh.setUint32(22, dataBytes.length, true);
      lh.setUint16(26, pathBytes.length, true);
      parts.push(new Uint8Array(lh.buffer), pathBytes, dataBytes);

      // Central directory entry (46 bytes)
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true);
      cd.setUint16(4, 20, true);
      cd.setUint16(6, 20, true);
      cd.setUint16(10, 0, true);
      cd.setUint32(16, crc, true);
      cd.setUint32(20, dataBytes.length, true);
      cd.setUint32(24, dataBytes.length, true);
      cd.setUint16(28, pathBytes.length, true);
      cd.setUint32(42, offset, true);
      cdParts.push(new Uint8Array(cd.buffer), pathBytes);

      offset += 30 + pathBytes.length + dataBytes.length;
    }

    const cdSize = cdParts.reduce((sum, p) => sum + p.length, 0);
    const eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true);
    eocd.setUint16(8, entries.length, true);
    eocd.setUint16(10, entries.length, true);
    eocd.setUint32(12, cdSize, true);
    eocd.setUint32(16, offset, true);

    return new Blob([...parts, ...cdParts, new Uint8Array(eocd.buffer)], {
      type: "application/zip",
    });
  }

  function defaultDownloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Tunda revoke agar browser sempat membaca stream download besar
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /**
   * Fixed Batch ZIP writer: selalu mengosongkan buffer antar batch
   * sehingga tidak terjadi kebocoran memori / duplikasi kumulatif.
   */
  function createBatchZipWriter(options = {}) {
    const batchSize = Math.max(1, parseInt(options.batchSize, 10) || 50);
    const filePrefix = options.filePrefix || "chatgpt-export";
    const downloadBlob = options.downloadBlob || defaultDownloadBlob;
    const onBatchSaved = options.onBatchSaved || (() => {});

    let pendingEntries = [];
    let pendingConvoCount = 0;
    let batchIndex = 0;
    let totalBatchesSaved = 0;

    async function addConversation(files) {
      for (const file of files) {
        pendingEntries.push(file);
      }
      pendingConvoCount++;

      if (pendingConvoCount >= batchSize) {
        await flush();
      }
    }

    async function flush() {
      if (!pendingEntries.length) return null;
      batchIndex++;
      const pad = String(batchIndex).padStart(2, "0");
      const filename = `${filePrefix}-part-${pad}.zip`;
      const entryCount = pendingEntries.length;
      const convoCount = pendingConvoCount;
      const blob = buildZipBlob(pendingEntries);

      // Reset total sebelum trigger download agar memori langsung bisa di-GC
      pendingEntries = [];
      pendingConvoCount = 0;

      await downloadBlob(blob, filename);
      totalBatchesSaved++;
      const info = { filename, batchIndex, entryCount, convoCount, byteSize: blob.size };
      onBatchSaved(info);
      return info;
    }

    return {
      addConversation,
      flush,
      getPendingCount: () => pendingConvoCount,
      getBatchesSaved: () => totalBatchesSaved,
    };
  }

  // ── src/exporters/folder-stream.js ──
  function isFolderStreamSupported() {
    return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
  }

  async function writeFileToDir(dirHandle, filename, content) {
    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
  }

  /**
   * Streaming writer berbasis File System Access API.
   * Menulis setiap file langsung ke disk (RAM nyaris konstan).
   */
  async function createFolderStreamWriter(rootDirHandle) {
    const subDirCache = new Map();

    async function getSubDir(name) {
      if (!name) return rootDirHandle;
      if (subDirCache.has(name)) return subDirCache.get(name);
      const handle = await rootDirHandle.getDirectoryHandle(name, { create: true });
      subDirCache.set(name, handle);
      return handle;
    }

    let writtenCount = 0;

    async function addConversation(files) {
      for (const file of files) {
        const parts = String(file.path || "").split("/").filter(Boolean);
        const filename = parts.pop();
        const folder = parts.join("/");
        let targetDir = rootDirHandle;
        if (folder) {
          const segments = folder.split("/");
          let current = "";
          for (const seg of segments) {
            current = current ? `${current}/${seg}` : seg;
            targetDir = await getSubDir(current);
          }
        }
        await writeFileToDir(targetDir, filename, file.data);
        writtenCount++;
      }
    }

    async function flush() {
      return { writtenCount };
    }

    return {
      addConversation,
      flush,
      getWrittenCount: () => writtenCount,
    };
  }

  // ── src/ui/styles.js ──
  const MODAL_CSS = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #e2e8f0;
    line-height: 1.45;
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(2, 6, 23, 0.72);
    backdrop-filter: blur(2px);
    z-index: 2147483647;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }

  .dialog {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 14px;
    padding: 20px 22px;
    max-width: 580px;
    width: 100%;
    max-height: 92vh;
    overflow-y: auto;
    color: #e2e8f0;
    box-shadow: 0 25px 50px rgba(0, 0, 0, 0.5);
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
  }

  .title-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  h2 {
    margin: 0;
    font-size: 16.5px;
    font-weight: 700;
    color: #f8fafc;
  }

  .badge {
    font-size: 10.5px;
    font-weight: 600;
    color: #93c5fd;
    background: rgba(59, 130, 246, 0.16);
    border: 1px solid rgba(59, 130, 246, 0.35);
    border-radius: 999px;
    padding: 2px 7px;
    white-space: nowrap;
  }

  .close-btn {
    appearance: none;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 6px;
    color: #94a3b8;
    font-size: 22px;
    cursor: pointer;
    line-height: 1;
    padding: 2px 6px;
    transition: color 0.15s, background 0.15s;
  }

  .close-btn:hover {
    color: #f8fafc;
    background: #334155;
  }

  .tabs {
    display: flex;
    gap: 6px;
    background: #0f172a;
    padding: 4px;
    border-radius: 10px;
    border: 1px solid #334155;
    margin-bottom: 12px;
  }

  .tab-btn {
    appearance: none;
    flex: 1;
    padding: 7px 10px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: #94a3b8;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }

  .tab-btn:hover {
    color: #e2e8f0;
  }

  .tab-btn.active {
    background: #3b82f6;
    color: #ffffff;
  }

  .tab-panel {
    display: none;
  }

  .tab-panel.active {
    display: block;
  }

  .status {
    color: #94a3b8;
    font-size: 13px;
    margin: 0 0 12px;
    word-break: break-word;
  }

  .status.error {
    color: #f87171;
  }

  .status.ready {
    color: #e2e8f0;
    font-weight: 500;
  }

  .status.warn {
    color: #fbbf24;
  }

  .status.done {
    color: #4ade80;
    font-weight: 600;
  }

  .controls {
    display: none;
  }

  .stats {
    background: #0f172a;
    border: 1px solid #334155;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 12px;
    color: #cbd5e1;
    margin-bottom: 12px;
    white-space: pre-line;
    line-height: 1.5;
  }

  .presets {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }

  .preset-btn {
    appearance: none;
    flex: 1;
    min-width: 120px;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid #475569;
    background: #0f172a;
    color: #cbd5e1;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    text-align: center;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
  }

  .preset-btn:hover {
    background: #1e293b;
    border-color: #64748b;
    color: #f8fafc;
  }

  .preset-btn.active {
    background: rgba(59, 130, 246, 0.2);
    border-color: #3b82f6;
    color: #bfdbfe;
  }

  .general-opts {
    display: flex;
    flex-direction: column;
    gap: 9px;
    margin-bottom: 12px;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
    color: #e2e8f0;
  }

  .check-label {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 13px;
    color: #e2e8f0;
    cursor: pointer;
    user-select: none;
  }

  .check-label.section-title {
    font-size: 12px;
    font-weight: 700;
    color: #86efac;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }

  /* Custom accessible checkbox — 100% immune to host page Tailwind resets */
  input[type="checkbox"] {
    appearance: none;
    -webkit-appearance: none;
    width: 16px;
    height: 16px;
    min-width: 16px;
    border: 1.5px solid #64748b;
    border-radius: 4px;
    background: #0f172a;
    cursor: pointer;
    display: inline-grid;
    place-content: center;
    margin: 0;
    transition: background 0.15s, border-color 0.15s;
  }

  input[type="checkbox"]:hover {
    border-color: #93c5fd;
  }

  input[type="checkbox"]:checked {
    background: #3b82f6;
    border-color: #3b82f6;
  }

  input[type="checkbox"]:checked::after {
    content: "";
    width: 9px;
    height: 5px;
    border-left: 2px solid #ffffff;
    border-bottom: 2px solid #ffffff;
    transform: rotate(-45deg) translateY(-1px);
  }

  input[type="checkbox"]:focus-visible,
  input[type="number"]:focus-visible,
  input[type="text"]:focus-visible,
  textarea:focus-visible,
  select:focus-visible,
  button:focus-visible {
    outline: 2px solid #60a5fa;
    outline-offset: 2px;
  }

  input[type="number"] {
    width: 88px;
    padding: 5px 8px;
    border-radius: 6px;
    border: 1px solid #475569;
    background: #0f172a;
    color: #f8fafc;
    font-size: 12.5px;
  }

  input[type="text"] {
    width: 100%;
    padding: 6px 9px;
    border-radius: 6px;
    border: 1px solid #475569;
    background: #0f172a;
    color: #f8fafc;
    font-size: 12.5px;
  }

  .card-section {
    background: #0f172a;
    border: 1px solid #334155;
    border-radius: 10px;
    padding: 12px;
    margin-bottom: 12px;
  }

  .section-label {
    font-size: 12px;
    font-weight: 700;
    color: #93c5fd;
    margin-bottom: 8px;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }

  select {
    appearance: none;
    -webkit-appearance: none;
    width: 100%;
    padding: 6px 30px 6px 9px;
    border-radius: 6px;
    border: 1px solid #475569;
    background-color: #1e293b;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23cbd5e1' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 9px center;
    color: #f8fafc;
    font-size: 12.5px;
    cursor: pointer;
  }

  select:disabled,
  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .sub-row {
    display: none;
    margin-top: 9px;
    font-size: 12px;
    color: #cbd5e1;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .sub-row.visible {
    display: flex;
  }

  .trim-options {
    display: none;
    margin-top: 10px;
    flex-direction: column;
    gap: 9px;
    font-size: 12px;
    color: #cbd5e1;
  }

  .trim-options.visible {
    display: flex;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .btn {
    appearance: none;
    padding: 8px 12px;
    border-radius: 8px;
    font-weight: 600;
    font-size: 12.5px;
    cursor: pointer;
    border: none;
    transition: filter 0.15s, background 0.15s;
  }

  .btn:hover:not(:disabled) {
    filter: brightness(1.08);
  }

  .btn-copy {
    flex: 1;
    min-width: 120px;
    background: #3b82f6;
    color: #ffffff;
  }

  .btn-copy.copied {
    background: #22c55e;
  }

  .btn-md {
    flex: 1;
    min-width: 110px;
    background: #10b981;
    color: #ffffff;
  }

  .btn-warn {
    background: #d97706;
    color: #ffffff;
  }

  .btn-danger {
    background: #dc2626;
    color: #ffffff;
  }

  .btn-secondary {
    border: 1px solid #475569;
    background: #0f172a;
    color: #e2e8f0;
  }

  .btn-ghost {
    border: 1px solid #475569;
    background: transparent;
    color: #cbd5e1;
  }

  .btn-sm {
    padding: 5px 9px;
    font-size: 11.5px;
  }

  .preview-wrap {
    display: none;
    margin-top: 12px;
  }

  .preview-wrap.visible {
    display: block;
  }

  .preview-ta {
    width: 100%;
    height: 200px;
    background: #0f172a;
    color: #cbd5e1;
    border: 1px solid #334155;
    border-radius: 8px;
    padding: 10px;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 11.5px;
    line-height: 1.45;
    resize: vertical;
  }

  .manual-ta {
    width: 100%;
    height: 60px;
    background: #1e293b;
    color: #e2e8f0;
    border: 1px solid #475569;
    border-radius: 6px;
    padding: 7px 9px;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
    font-size: 11.5px;
    resize: vertical;
    margin-top: 6px;
  }

  .bulk-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-bottom: 8px;
  }

  .bulk-meta-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    color: #94a3b8;
    margin: 6px 0;
  }

  .bulk-list {
    max-height: 200px;
    overflow-y: auto;
    border: 1px solid #334155;
    border-radius: 8px;
    background: #1e293b;
    padding: 4px;
  }

  .bulk-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
  }

  .bulk-item:hover {
    background: #334155;
  }

  .bulk-item-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #e2e8f0;
  }

  .bulk-item-meta {
    font-size: 10.5px;
    color: #94a3b8;
    white-space: nowrap;
  }

  .tag-done {
    color: #4ade80;
    font-size: 10.5px;
    font-weight: 600;
    white-space: nowrap;
  }

  .tag-arch {
    color: #fbbf24;
    font-size: 10.5px;
    white-space: nowrap;
  }

  .bulk-empty {
    padding: 18px 10px;
    text-align: center;
    font-size: 12px;
    color: #64748b;
  }

  .progress-wrap {
    display: none;
    margin-top: 10px;
  }

  .progress-wrap.visible {
    display: block;
  }

  .progress-track {
    width: 100%;
    height: 8px;
    background: #334155;
    border-radius: 999px;
    overflow: hidden;
    margin-bottom: 6px;
  }

  .progress-bar {
    height: 100%;
    width: 0%;
    background: #3b82f6;
    transition: width 0.2s ease;
  }

  .progress-bar.done {
    background: #22c55e;
  }

  .progress-bar.warn {
    background: #f59e0b;
  }

  .hint-note {
    font-size: 11px;
    color: #94a3b8;
    margin-top: 6px;
    line-height: 1.4;
  }

  .footer-note {
    margin-top: 10px;
    font-size: 11px;
    color: #64748b;
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .lang-toggle {
    display: inline-flex;
    background: #0f172a;
    border: 1px solid #334155;
    border-radius: 7px;
    padding: 2px;
  }

  .lang-btn {
    appearance: none;
    border: none;
    background: transparent;
    color: #94a3b8;
    font-size: 10.5px;
    font-weight: 700;
    padding: 3px 7px;
    border-radius: 5px;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }

  .lang-btn.active {
    background: #3b82f6;
    color: #ffffff;
  }
  `;

  // ── src/ui/modal-shadow.js ──
  function createExporterModal() {
    document.getElementById("cge-single-overlay")?.remove();

    const host = document.createElement("div");
    host.id = "cge-single-overlay";
    const shadow = host.attachShadow({ mode: "open" });

    let currentLang = getSavedLang();

    const presetButtonsHtml = Object.values(PRESETS)
      .map(
        (p) =>
          `<button type="button" class="preset-btn" data-preset="${p.id}" title="${p.description}">${p.label}</button>`
      )
      .join("");

    const folderOk = isFolderStreamSupported();

    shadow.innerHTML = `
      <style>${MODAL_CSS}</style>
      <div class="backdrop" id="cge-backdrop">
        <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="cge-title">
          <div class="header">
            <div class="title-wrap">
              <h2 id="cge-title">ChatGPT Session Handoff</h2>
              <span class="badge">v0.6.4 · Shadow DOM</span>
            </div>
            <div class="header-actions">
              <div class="lang-toggle" role="group" aria-label="Language">
                <button type="button" class="lang-btn" data-lang="id">ID</button>
                <button type="button" class="lang-btn" data-lang="en">EN</button>
              </div>
              <button type="button" class="close-btn" id="cge-close" aria-label="Close">&times;</button>
            </div>
          </div>

          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn active" data-tab="single" data-i18n="tabSingle" role="tab"></button>
            <button type="button" class="tab-btn" data-tab="bulk" data-i18n="tabBulk" role="tab"></button>
          </div>

          <!-- TAB 1: SINGLE ACTIVE CHAT -->
          <div class="tab-panel active" id="cge-panel-single">
            <p class="status" id="cge-status"></p>

            <div class="controls" id="cge-controls">
              <div class="stats" id="cge-stats"></div>

              <div class="presets" id="cge-presets">
                ${presetButtonsHtml}
              </div>

              <div class="general-opts">
                <label class="check-label">
                  <input type="checkbox" id="cge-handoff" checked />
                  <span data-i18n="labelHandoff"></span>
                </label>
                <label class="check-label">
                  <input type="checkbox" id="cge-redact" />
                  <span data-i18n="labelRedact"></span>
                </label>
                <label class="row">
                  <span data-i18n="labelLastN"></span>
                  <input type="number" id="cge-last" min="1" placeholder="Semua" />
                </label>
              </div>

              <div class="card-section">
                <div class="section-label" data-i18n="sectionCode"></div>
                <select id="cge-code-mode">
                  <option value="keep" data-i18n="codeKeep"></option>
                  <option value="recent" data-i18n="codeRecent"></option>
                  <option value="truncate" data-i18n="codeTruncate"></option>
                  <option value="strip" data-i18n="codeStrip"></option>
                </select>
                <div class="sub-row" id="cge-code-recent-wrap">
                  <span data-i18n="labelCodeRecent"></span>
                  <input type="number" id="cge-code-recent" min="0" value="2" />
                </div>
                <div class="sub-row" id="cge-code-lines-wrap">
                  <span data-i18n="labelCodeLines"></span>
                  <input type="number" id="cge-code-lines" min="2" value="20" />
                </div>
              </div>

              <div class="card-section">
                <label class="check-label section-title">
                  <input type="checkbox" id="cge-trim-enabled" />
                  <span data-i18n="sectionTrim"></span>
                </label>
                <div class="trim-options" id="cge-trim-options">
                  <label class="row">
                    <span data-i18n="labelTrimChars"></span>
                    <input type="number" id="cge-trim-chars" min="100" step="100" value="1500" />
                  </label>
                  <label class="row">
                    <span data-i18n="labelTrimMode"></span>
                    <select id="cge-trim-mode" style="width:auto;min-width:210px">
                      <option value="head_tail" data-i18n="trimHeadTail"></option>
                      <option value="head" data-i18n="trimHead"></option>
                      <option value="drop" data-i18n="trimDrop"></option>
                    </select>
                  </label>
                  <label class="check-label">
                    <input type="checkbox" id="cge-trim-assistant-only" checked />
                    <span data-i18n="labelTrimAssistantOnly"></span>
                  </label>
                </div>
              </div>

              <div class="actions">
                <button type="button" class="btn btn-copy" id="cge-copy" data-i18n="btnCopy"></button>
                <button type="button" class="btn btn-md" id="cge-dl-md" data-i18n="btnDownloadMd"></button>
                <button type="button" class="btn btn-secondary" id="cge-preview-btn" data-i18n="btnPreview"></button>
                <button type="button" class="btn btn-ghost" id="cge-dl-json" title="Download raw JSON">.json</button>
              </div>

              <div class="preview-wrap" id="cge-preview-wrap">
                <textarea class="preview-ta" id="cge-preview" readonly></textarea>
              </div>
            </div>
          </div>

          <!-- TAB 2: SELECTIVE BULK -->
          <div class="tab-panel" id="cge-panel-bulk">
            <p class="status" id="cge-bulk-status"></p>

            <div class="card-section">
              <div class="section-label" data-i18n="bulkSection1"></div>
              <div class="bulk-toolbar">
                <button type="button" class="btn btn-secondary btn-sm" id="cge-load-active" data-i18n="btnLoadActive"></button>
                <button type="button" class="btn btn-secondary btn-sm" id="cge-load-archived" data-i18n="btnLoadArchived"></button>
                <button type="button" class="btn btn-ghost btn-sm" id="cge-reset-cp" data-i18n="btnResetCp"></button>
              </div>
              <div class="hint-note" data-i18n="lockedHint"></div>
              <textarea class="manual-ta" id="cge-manual-ids"></textarea>
              <div style="margin-top:6px">
                <button type="button" class="btn btn-secondary btn-sm" id="cge-add-manual" data-i18n="btnAddManual"></button>
              </div>
            </div>

            <div class="card-section">
              <div class="section-label" data-i18n="bulkSection2"></div>
              <div class="bulk-toolbar">
                <input type="text" id="cge-bulk-search" style="flex:1;min-width:140px" />
                <button type="button" class="btn btn-secondary btn-sm" id="cge-sel-all" data-i18n="btnSelAll"></button>
                <button type="button" class="btn btn-secondary btn-sm" id="cge-sel-pending" data-i18n="btnSelPending"></button>
                <button type="button" class="btn btn-ghost btn-sm" id="cge-sel-none" data-i18n="btnSelNone"></button>
              </div>
              <div class="bulk-meta-row">
                <span id="cge-bulk-count"></span>
                <span id="cge-cp-summary"></span>
              </div>
              <div class="bulk-list" id="cge-bulk-list"></div>
            </div>

            <div class="card-section">
              <div class="section-label" data-i18n="bulkSection3"></div>
              <div class="general-opts" style="margin-bottom:6px">
                <label class="row">
                  <span data-i18n="labelTarget"></span>
                  <select id="cge-bulk-target" style="width:auto;min-width:250px">
                    <option value="folder" ${folderOk ? "" : "disabled"} data-i18n="${
      folderOk ? "targetFolderSupported" : "targetFolderUnsupported"
    }"></option>
                    <option value="zip" ${folderOk ? "" : "selected"} data-i18n="targetZip"></option>
                  </select>
                </label>
                <div class="sub-row ${folderOk ? "" : "visible"}" id="cge-batch-size-wrap">
                  <span data-i18n="labelBatchSize"></span>
                  <input type="number" id="cge-batch-size" min="1" max="500" value="50" />
                </div>
                <label class="check-label">
                  <input type="checkbox" id="cge-bulk-apply-filter" checked />
                  <span data-i18n="labelBulkFilter"></span>
                </label>
                <label class="check-label">
                  <input type="checkbox" id="cge-bulk-include-json" checked />
                  <span data-i18n="labelBulkJson"></span>
                </label>
                <label class="check-label">
                  <input type="checkbox" id="cge-bulk-skip-done" checked />
                  <span data-i18n="labelBulkSkipDone"></span>
                </label>
              </div>
            </div>

            <div class="actions">
              <button type="button" class="btn btn-md" id="cge-bulk-start" data-i18n="btnBulkStart"></button>
              <button type="button" class="btn btn-warn" id="cge-bulk-pause" style="display:none" data-i18n="btnPause"></button>
              <button type="button" class="btn btn-danger" id="cge-bulk-cancel" style="display:none" data-i18n="btnCancel"></button>
            </div>

            <div class="progress-wrap" id="cge-bulk-progress-wrap">
              <div class="progress-track">
                <div class="progress-bar" id="cge-bulk-bar"></div>
              </div>
              <div class="hint-note" id="cge-bulk-detail"></div>
            </div>
          </div>

          <div class="footer-note">
            <span data-i18n="footerHeuristic"></span>
            <span>Based on @ocombe</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(host);

    const $ = (sel) => shadow.querySelector(sel);
    const els = {
      host,
      shadow,
      backdrop: $("#cge-backdrop"),
      closeBtn: $("#cge-close"),
      langBtns: Array.from(shadow.querySelectorAll(".lang-btn")),
      tabBtns: Array.from(shadow.querySelectorAll(".tab-btn")),
      panelSingle: $("#cge-panel-single"),
      panelBulk: $("#cge-panel-bulk"),
      status: $("#cge-status"),
      controls: $("#cge-controls"),
      stats: $("#cge-stats"),
      presetBtns: Array.from(shadow.querySelectorAll(".preset-btn")),
      handoff: $("#cge-handoff"),
      redact: $("#cge-redact"),
      lastN: $("#cge-last"),
      codeMode: $("#cge-code-mode"),
      codeRecentWrap: $("#cge-code-recent-wrap"),
      codeRecent: $("#cge-code-recent"),
      codeLinesWrap: $("#cge-code-lines-wrap"),
      codeLines: $("#cge-code-lines"),
      trimEnabled: $("#cge-trim-enabled"),
      trimOptions: $("#cge-trim-options"),
      trimChars: $("#cge-trim-chars"),
      trimMode: $("#cge-trim-mode"),
      trimAssistantOnly: $("#cge-trim-assistant-only"),
      copyBtn: $("#cge-copy"),
      dlMdBtn: $("#cge-dl-md"),
      previewBtn: $("#cge-preview-btn"),
      dlJsonBtn: $("#cge-dl-json"),
      previewWrap: $("#cge-preview-wrap"),
      preview: $("#cge-preview"),
      bulkStatus: $("#cge-bulk-status"),
      loadActiveBtn: $("#cge-load-active"),
      loadArchivedBtn: $("#cge-load-archived"),
      resetCpBtn: $("#cge-reset-cp"),
      manualIds: $("#cge-manual-ids"),
      addManualBtn: $("#cge-add-manual"),
      bulkSearch: $("#cge-bulk-search"),
      selAllBtn: $("#cge-sel-all"),
      selPendingBtn: $("#cge-sel-pending"),
      selNoneBtn: $("#cge-sel-none"),
      bulkCount: $("#cge-bulk-count"),
      cpSummary: $("#cge-cp-summary"),
      bulkList: $("#cge-bulk-list"),
      bulkTarget: $("#cge-bulk-target"),
      batchSizeWrap: $("#cge-batch-size-wrap"),
      batchSize: $("#cge-batch-size"),
      bulkApplyFilter: $("#cge-bulk-apply-filter"),
      bulkIncludeJson: $("#cge-bulk-include-json"),
      bulkSkipDone: $("#cge-bulk-skip-done"),
      bulkStartBtn: $("#cge-bulk-start"),
      bulkPauseBtn: $("#cge-bulk-pause"),
      bulkCancelBtn: $("#cge-bulk-cancel"),
      bulkProgressWrap: $("#cge-bulk-progress-wrap"),
      bulkBar: $("#cge-bulk-bar"),
      bulkDetail: $("#cge-bulk-detail"),
    };

    function applyLang(lang) {
      currentLang = normalizeLang(lang);
      saveLang(currentLang);
      const dict = getDict(currentLang);

      els.langBtns.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.lang === currentLang);
      });

      shadow.querySelectorAll("[data-i18n]").forEach((node) => {
        const key = node.getAttribute("data-i18n");
        if (typeof dict[key] === "string") {
          node.textContent = dict[key];
        }
      });

      els.lastN.placeholder = dict.placeholderAll;
      els.manualIds.placeholder = dict.manualPlaceholder;
      els.bulkSearch.placeholder = dict.searchPlaceholder;
      els.previewBtn.textContent = els.previewWrap.classList.contains("visible")
        ? dict.btnClosePreview
        : dict.btnPreview;
    }

    applyLang(currentLang);

    const close = () => host.remove();
    els.closeBtn.addEventListener("click", close);
    els.backdrop.addEventListener("click", (e) => {
      if (e.target === els.backdrop) close();
    });

    function switchTab(tabName) {
      els.tabBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
      els.panelSingle.classList.toggle("active", tabName === "single");
      els.panelBulk.classList.toggle("active", tabName === "bulk");
    }

    els.tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    function readOptions() {
      return {
        lang: currentLang,
        handoff: els.handoff.checked,
        redactEnabled: els.redact.checked,
        lastN: els.lastN.value,
        codeMode: els.codeMode.value,
        codeRecent: els.codeRecent.value,
        codeLines: els.codeLines.value,
        trimEnabled: els.trimEnabled.checked,
        trimChars: els.trimChars.value,
        trimMode: els.trimMode.value,
        trimAssistantOnly: els.trimAssistantOnly.checked,
      };
    }

    function applyPreset(presetId) {
      const preset = PRESETS[presetId];
      if (!preset) return;
      els.handoff.checked = preset.handoff;
      els.lastN.value = preset.lastN;
      els.codeMode.value = preset.codeMode;
      els.codeRecent.value = String(preset.codeRecent);
      els.codeLines.value = String(preset.codeLines);
      els.trimEnabled.checked = preset.trimEnabled;
      els.trimChars.value = String(preset.trimChars);
      els.trimMode.value = preset.trimMode;
      els.trimAssistantOnly.checked = preset.trimAssistantOnly;
      setActivePreset(presetId);
    }

    function setActivePreset(presetId) {
      els.presetBtns.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.preset === presetId);
      });
    }

    function syncConditionalUI() {
      const cm = els.codeMode.value;
      els.codeRecentWrap.classList.toggle("visible", cm === "recent");
      els.codeLinesWrap.classList.toggle("visible", cm === "truncate");
      els.trimOptions.classList.toggle("visible", els.trimEnabled.checked);
      els.batchSizeWrap.classList.toggle("visible", els.bulkTarget.value === "zip");
    }

    function setStatus(text, kind = "default") {
      els.status.textContent = text;
      els.status.className = "status" + (kind ? ` ${kind}` : "");
    }

    function setBulkStatus(text, kind = "default") {
      els.bulkStatus.textContent = text;
      els.bulkStatus.className = "status" + (kind ? ` ${kind}` : "");
    }

    return {
      els,
      close,
      switchTab,
      applyLang,
      getLang: () => currentLang,
      readOptions,
      applyPreset,
      setActivePreset,
      syncConditionalUI,
      setStatus,
      setBulkStatus,
    };
  }

  // ── src/index.js ──
  function formatShortDate(unixSeconds) {
    if (!unixSeconds) return "";
    try {
      return new Date(unixSeconds * 1000).toISOString().slice(0, 10);
    } catch {
      return "";
    }
  }
  async function runExporter() {
    const modal = createExporterModal();
    const { els } = modal;
    const t = () => getDict(modal.getLang());
    const headers = createHeaders();
    const checkpoint = createCheckpointStore();

    // Default ke preset Balanced Handoff agar pengaturan filter langsung siap dipakai kedua tab
    modal.applyPreset("balanced");
    modal.syncConditionalUI();
    modal.setBulkStatus(t().bulkIdle);

    els.langBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        modal.applyLang(btn.dataset.lang);
        renderBulkList();
        if (els.controls.style.display === "block" && typeof refreshStatsRef === "function") {
          refreshStatsRef();
        }
      });
    });
    let refreshStatsRef = null;

    // Ambil session token sekali untuk dipakai mode Single & Bulk
    let cachedToken = null;
    async function ensureToken() {
      if (cachedToken) return cachedToken;
      cachedToken = await fetchSessionToken();
      return cachedToken;
    }

    // ── Shared Pause / Cancel Controller untuk mode Bulk ───────────────
    let isPaused = false;
    let isRunning = false;
    let activeAbort = null;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    async function waitIfPaused() {
      while (isPaused && isRunning) {
        await sleep(250);
      }
    }

    const rateFetcher = createRateLimitedFetcher({
      baseDelayMs: 650,
      maxRetries: 6,
      onWaitIfPaused: waitIfPaused,
      onRetry: ({ attempt, maxRetries, waitMs, reason }) => {
        const secs = (waitMs / 1000).toFixed(1);
        modal.setBulkStatus(
          `${reason} — retry ${attempt}/${maxRetries} dalam ${secs} dtk...`,
          "warn"
        );
        els.bulkBar.classList.add("warn");
      },
    });

    // ── TAB 2: SELECTIVE BULK LOGIC ────────────────────────────────────
    let bulkItems = []; // [{ id, title, updateTime, isArchived }]
    const selectedIds = new Set();

    function refreshCpSummary() {
      const sum = checkpoint.getSummary();
      els.cpSummary.textContent = t().cpSummary(sum.exportedCount, sum.failedCount);
    }

    function getFilteredBulkItems() {
      const q = els.bulkSearch.value.trim().toLowerCase();
      if (!q) return bulkItems;
      return bulkItems.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q)
      );
    }

    function renderBulkList() {
      refreshCpSummary();
      const visible = getFilteredBulkItems();
      els.bulkCount.textContent = t().bulkSelectedOf(selectedIds.size, bulkItems.length);

      if (!visible.length) {
        els.bulkList.innerHTML = `<div class="bulk-empty">${
          bulkItems.length ? t().bulkNoMatch : t().bulkEmpty
        }</div>`;
        return;
      }

      const frag = document.createDocumentFragment();
      for (const item of visible) {
        const label = document.createElement("label");
        label.className = "bulk-item";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = selectedIds.has(item.id);
        cb.addEventListener("change", () => {
          if (cb.checked) selectedIds.add(item.id);
          else selectedIds.delete(item.id);
          els.bulkCount.textContent = t().bulkSelectedOf(selectedIds.size, bulkItems.length);
        });

        const titleSpan = document.createElement("span");
        titleSpan.className = "bulk-item-title";
        titleSpan.textContent = item.title;
        titleSpan.title = `${item.title} (${item.id})`;

        label.appendChild(cb);
        label.appendChild(titleSpan);

        if (item.isArchived) {
          const archTag = document.createElement("span");
          archTag.className = "tag-arch";
          archTag.textContent = "Arsip";
          label.appendChild(archTag);
        }

        if (checkpoint.isExported(item.id)) {
          const doneTag = document.createElement("span");
          doneTag.className = "tag-done";
          doneTag.textContent = "✓";
          doneTag.title = "Sudah pernah diekspor (checkpoint)";
          label.appendChild(doneTag);
        }

        const metaSpan = document.createElement("span");
        metaSpan.className = "bulk-item-meta";
        metaSpan.textContent = formatShortDate(item.updateTime) || item.id.slice(0, 8);
        label.appendChild(metaSpan);

        frag.appendChild(label);
      }

      els.bulkList.innerHTML = "";
      els.bulkList.appendChild(frag);
    }

    function mergeBulkItems(incoming, autoSelectNew = true) {
      const existingMap = new Map(bulkItems.map((it) => [it.id, it]));
      let added = 0;
      for (const item of incoming) {
        if (!existingMap.has(item.id)) {
          existingMap.set(item.id, item);
          added++;
          if (autoSelectNew && !checkpoint.isExported(item.id)) {
            selectedIds.add(item.id);
          }
        }
      }
      bulkItems = Array.from(existingMap.values());
      renderBulkList();
      return added;
    }

    async function loadList(isArchived) {
      if (isRunning) return;
      const label = isArchived ? "Archived" : "Active";
      modal.setBulkStatus(`Mengambil daftar percakapan ${label}...`);
      els.loadActiveBtn.disabled = true;
      els.loadArchivedBtn.disabled = true;
      try {
        const token = await ensureToken();
        const loaded = await fetchAllConversationMeta({
          isArchived,
          token,
          headers,
          fetcher: rateFetcher,
          onProgress: ({ loaded: n, total }) => {
            modal.setBulkStatus(`Memuat ${label}... ${n}/${total}`);
          },
        });
        const added = mergeBulkItems(loaded, true);
        modal.setBulkStatus(
          `Berhasil memuat ${loaded.length} percakapan ${label} (+${added} baru).`,
          "ready"
        );
      } catch (e) {
        modal.setBulkStatus(`Gagal memuat daftar ${label} (${e.message}).`, "error");
      } finally {
        els.loadActiveBtn.disabled = false;
        els.loadArchivedBtn.disabled = false;
      }
    }

    els.loadActiveBtn.addEventListener("click", () => loadList(false));
    els.loadArchivedBtn.addEventListener("click", () => loadList(true));

    els.addManualBtn.addEventListener("click", () => {
      const ids = parseManualIds(els.manualIds.value);
      if (!ids.length) {
        modal.setBulkStatus("Tidak ada URL /c/<id> atau ID valid yang ditemukan.", "warn");
        return;
      }
      const items = ids.map((id) => ({
        id,
        title: `Manual (${id.slice(0, 8)})`,
        updateTime: null,
        isArchived: false,
      }));
      const added = mergeBulkItems(items, true);
      els.manualIds.value = "";
      modal.setBulkStatus(`Ditambahkan ${added} ID manual ke daftar.`, "ready");
    });

    els.resetCpBtn.addEventListener("click", () => {
      checkpoint.clear();
      renderBulkList();
      modal.setBulkStatus("Checkpoint resume telah direset.", "ready");
    });

    els.bulkSearch.addEventListener("input", renderBulkList);
    els.bulkTarget.addEventListener("change", () => modal.syncConditionalUI());

    els.selAllBtn.addEventListener("click", () => {
      getFilteredBulkItems().forEach((it) => selectedIds.add(it.id));
      renderBulkList();
    });

    els.selPendingBtn.addEventListener("click", () => {
      selectedIds.clear();
      bulkItems.forEach((it) => {
        if (!checkpoint.isExported(it.id)) selectedIds.add(it.id);
      });
      renderBulkList();
    });

    els.selNoneBtn.addEventListener("click", () => {
      selectedIds.clear();
      renderBulkList();
    });

    els.bulkPauseBtn.addEventListener("click", () => {
      isPaused = !isPaused;
      els.bulkPauseBtn.textContent = isPaused ? "Resume" : "Pause";
      modal.setBulkStatus(isPaused ? "Export dijeda." : "Melanjutkan export...", isPaused ? "warn" : "ready");
    });

    els.bulkCancelBtn.addEventListener("click", () => {
      if (activeAbort) activeAbort.abort();
      isPaused = false;
    });

    els.bulkStartBtn.addEventListener("click", async () => {
      if (isRunning) return;
      const picked = bulkItems.filter((it) => selectedIds.has(it.id));
      if (!picked.length) {
        modal.setBulkStatus("Pilih minimal 1 percakapan untuk diekspor.", "warn");
        return;
      }

      const skipDone = els.bulkSkipDone.checked;
      const queue = checkpoint.getPending(picked, skipDone);
      if (!queue.length) {
        modal.setBulkStatus("Semua percakapan yang dipilih sudah tercatat di checkpoint.", "done");
        return;
      }

      const targetMode = els.bulkTarget.value;
      let writer;
      try {
        if (targetMode === "folder" && isFolderStreamSupported()) {
          const dirHandle = await window.showDirectoryPicker({ mode: "readwrite" });
          writer = await createFolderStreamWriter(dirHandle);
        } else {
          const batchSize = parseInt(els.batchSize.value, 10) || 50;
          writer = createBatchZipWriter({
            batchSize,
            filePrefix: "chatgpt-context-export",
            onBatchSaved: (info) => {
              els.bulkDetail.textContent = `Batch #${info.batchIndex} disimpan: ${info.filename} (${info.convoCount} chat)`;
            },
          });
        }
      } catch (e) {
        modal.setBulkStatus(`Pemilihan folder dibatalkan (${e.message}).`, "warn");
        return;
      }

      isRunning = true;
      isPaused = false;
      activeAbort = new AbortController();
      els.bulkStartBtn.disabled = true;
      els.bulkPauseBtn.style.display = "inline-block";
      els.bulkPauseBtn.textContent = "Pause";
      els.bulkCancelBtn.style.display = "inline-block";
      els.bulkProgressWrap.classList.add("visible");
      els.bulkBar.classList.remove("done", "warn");
      els.bulkBar.style.width = "0%";

      const applyFilter = els.bulkApplyFilter.checked;
      const includeJson = els.bulkIncludeJson.checked;
      const filterOpts = modal.readOptions();

      let succeeded = 0;
      let failed = 0;

      try {
        const token = await ensureToken();

        for (let i = 0; i < queue.length; i++) {
          await waitIfPaused();
          if (activeAbort.signal.aborted) throw new Error("Dibatalkan oleh pengguna");

          const item = queue[i];
          const pct = Math.round(((i + 1) / queue.length) * 100);
          modal.setBulkStatus(`Mengunduh ${i + 1}/${queue.length}: ${item.title}`);
          els.bulkBar.classList.remove("warn");
          els.bulkBar.style.width = `${pct}%`;

          try {
            const convo = await fetchConversation(
              item.id,
              token,
              headers,
              rateFetcher,
              activeAbort.signal
            );
            const realTitle = convo.title || item.title || "Untitled";
            const dateStr = convo.create_time
              ? new Date(convo.create_time * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC"
              : "-";
            const fname = `${sanitizeFilename(realTitle)}_${item.id.slice(0, 8)}`;
            const msgs = extractActiveMessages(convo);
            const { md } = buildMarkdown({ title: realTitle, dateStr }, msgs, filterOpts, applyFilter);

            const files = [{ path: `markdown/${fname}.md`, data: md }];
            if (includeJson) {
              files.push({ path: `json/${fname}.json`, data: JSON.stringify(convo, null, 2) });
            }

            await writer.addConversation(files);
            checkpoint.markExported(item.id);
            succeeded++;
            els.bulkDetail.textContent = `Selesai: ${succeeded} · Gagal: ${failed} · Delay adaptif: ${rateFetcher.getCurrentDelayMs()}ms`;
          } catch (err) {
            if (activeAbort.signal.aborted) throw err;
            failed++;
            checkpoint.markFailed(item.id, item.title, err.message);
            els.bulkDetail.textContent = `Gagal "${item.title}": ${err.message}`;
          }

          if (i < queue.length - 1) {
            await sleep(rateFetcher.getCurrentDelayMs());
          }
        }

        await writer.flush();
        els.bulkBar.classList.add("done");
        els.bulkBar.style.width = "100%";
        modal.setBulkStatus(
          `Selesai! ${succeeded} berhasil${failed ? `, ${failed} gagal` : ""}.`,
          failed ? "warn" : "done"
        );
      } catch (e) {
        await writer.flush().catch(() => {});
        modal.setBulkStatus(`Export berhenti: ${e.message} (progress tersimpan di checkpoint).`, "warn");
      } finally {
        isRunning = false;
        isPaused = false;
        activeAbort = null;
        els.bulkStartBtn.disabled = false;
        els.bulkPauseBtn.style.display = "none";
        els.bulkCancelBtn.style.display = "none";
        renderBulkList();
      }
    });

    renderBulkList();

    // ── TAB 1: SINGLE ACTIVE CHAT LOGIC ────────────────────────────────
    const cid = parseConversationId(location.pathname);
    if (!cid) {
      modal.setStatus(
        "URL bukan halaman percakapan (/c/<id>). Gunakan tab Selective Bulk untuk memilih banyak chat sekaligus.",
        "warn"
      );
      modal.switchTab("bulk");
      return;
    }

    modal.setStatus("Mengambil session token...");
    let token;
    try {
      token = await ensureToken();
    } catch (e) {
      modal.setStatus(`Gagal mengambil session token (${e.message}). Pastikan kamu sudah login.`, "error");
      return;
    }

    modal.setStatus(`Mengunduh percakapan ${cid.slice(0, 8)}...`);
    let convo;
    try {
      convo = await fetchConversation(cid, token, headers, rateFetcher);
    } catch (e) {
      modal.setStatus(`Gagal mengambil isi chat (${e.message}).`, "error");
      return;
    }

    const title = convo.title || "Untitled";
    const dateStr = convo.create_time
      ? new Date(convo.create_time * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC"
      : "-";
    const allMessages = extractActiveMessages(convo);
    const meta = { title, dateStr };
    const fname = `${sanitizeFilename(title)}_${cid.slice(0, 8)}`;

    function refreshStats() {
      modal.syncConditionalUI();
      const opts = modal.readOptions();
      const raw = buildMarkdown(meta, allMessages, opts, false);
      const filtered = buildMarkdown(meta, allMessages, opts, true);

      let line1 = t().statLine(
        filtered.count,
        filtered.total,
        formatNumber(filtered.md.length),
        formatNumber(filtered.estTokens)
      );

      if (filtered.md.length < raw.md.length && raw.md.length > 0) {
        const pctSaved = Math.round(((raw.md.length - filtered.md.length) / raw.md.length) * 100);
        line1 += t().statSaved(pctSaved, formatNumber(raw.estTokens));
      }

      const isEn = modal.getLang() === "en";
      const tags = [];
      if (filtered.removedCode) tags.push(isEn ? `${filtered.removedCode} code stripped` : `${filtered.removedCode} kode dihapus`);
      if (filtered.truncatedCode) tags.push(isEn ? `${filtered.truncatedCode} code truncated` : `${filtered.truncatedCode} kode dipangkas`);
      if (filtered.trimmedMsgs) tags.push(isEn ? `${filtered.trimmedMsgs} msgs trimmed` : `${filtered.trimmedMsgs} pesan dipotong`);
      if (filtered.redactedCount) tags.push(isEn ? `${filtered.redactedCount} redacted` : `${filtered.redactedCount} disensor`);

      els.stats.textContent = tags.length ? `${line1}\nFilter: ${tags.join(" · ")}` : line1;

      if (els.previewWrap.classList.contains("visible")) {
        els.preview.value = filtered.md;
      }
    }

    refreshStatsRef = refreshStats;
    modal.setStatus(title, "ready");
    els.controls.style.display = "block";
    refreshStats();

    els.presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        modal.applyPreset(btn.dataset.preset);
        refreshStats();
      });
    });

    [
      els.handoff,
      els.redact,
      els.lastN,
      els.codeMode,
      els.codeRecent,
      els.codeLines,
      els.trimEnabled,
      els.trimChars,
      els.trimMode,
      els.trimAssistantOnly,
    ].forEach((el) => {
      const onManualChange = () => {
        modal.setActivePreset(null);
        refreshStats();
      };
      el.addEventListener("change", onManualChange);
      el.addEventListener("input", onManualChange);
    });

    els.previewBtn.addEventListener("click", () => {
      const isHidden = !els.previewWrap.classList.contains("visible");
      els.previewWrap.classList.toggle("visible", isHidden);
      els.previewBtn.textContent = isHidden ? t().btnClosePreview : t().btnPreview;
      if (isHidden) {
        els.preview.value = buildMarkdown(meta, allMessages, modal.readOptions(), true).md;
      }
    });

    els.copyBtn.addEventListener("click", async () => {
      const { md } = buildMarkdown(meta, allMessages, modal.readOptions(), true);
      try {
        await navigator.clipboard.writeText(md);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = md;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      els.copyBtn.textContent = t().btnCopied;
      els.copyBtn.classList.add("copied");
      setTimeout(() => {
        els.copyBtn.textContent = t().btnCopy;
        els.copyBtn.classList.remove("copied");
      }, 1500);
    });

    els.dlMdBtn.addEventListener("click", () => {
      const { md } = buildMarkdown(meta, allMessages, modal.readOptions(), true);
      downloadFile(md, `${fname}.md`, "text/markdown;charset=utf-8");
    });

    els.dlJsonBtn.addEventListener("click", () => {
      downloadFile(JSON.stringify(convo, null, 2), `${fname}.json`, "application/json;charset=utf-8");
    });
  }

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
    style.textContent = `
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
    `;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cge-fab";
    btn.title = "Open / Close ChatGPT Session Handoff (v0.6.4)";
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

})();

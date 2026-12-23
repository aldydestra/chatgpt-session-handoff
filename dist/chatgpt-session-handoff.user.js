// ==UserScript==
// @name         ChatGPT Session Handoff
// @namespace    https://github.com/aldydestra/chatgpt-session-handoff
// @version      1.0.2
// @description  Token-saving ChatGPT session handoff & context exporter (two-zone digest + full recent context, GenUI/JSX cleanup, 5-tier presets, Simple/Advanced UI, selective bulk picker, adaptive 429 rate limiter, resume checkpoint, disk streaming, fixed batch ZIP, redactor, ID/EN UI). Based on @ocombe's gist.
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

// ── ChatGPT Session Handoff v1.0.2 (Context Exporter + Selective Bulk) ──
// Modular build: Two-Zone Handoff, GenUI/JSX Cleanup, 5-Tier Presets,
//                Simple/Advanced Shadow DOM UI, ID/EN Toggle, Redactor,
//                Selective Picker, Adaptive 429 Limiter, Resume Checkpoint,
//                File System Access API & Fixed Batch ZIP
// Repo: https://github.com/aldydestra/chatgpt-session-handoff
//
// Based on: ChatGPT Conversation Exporter by @ocombe
// Upstream Gist: https://gist.github.com/ocombe/1d7604bd29a91ceb716304ef8b5aa4b5
// ───────────────────────────────────────────────────────────────────────────

(() => {
  "use strict";
  // ── src/core/utils.js ──
  const PRESETS = {
    full: {
      id: "full",
      label: "Full",
      description: "Arsip mentah utuh tanpa filter",
      handoff: false,
      pinnedStatus: false,
      roleMode: "both",
      stripGenUi: false,
      collapseSandbox: false,
      mergeAssistant: false,
      skipNarration: false,
      digestEarlier: false,
      recentFullTurns: 0,
      digestMaxChars: 220,
      protectLastAssistant: 0,
      lastN: "",
      codeMode: "keep",
      codeRecent: 2,
      codeLines: 20,
      trimEnabled: false,
      trimChars: 2500,
      trimMode: "head_tail",
      trimAssistantOnly: true,
    },
    upper_balance: {
      id: "upper_balance",
      label: "Deep",
      description: "Handoff mendalam: status card + ringkas awal + 36 turn terbaru & semua kode utuh",
      handoff: true,
      pinnedStatus: true,
      roleMode: "both",
      stripGenUi: true,
      collapseSandbox: true,
      mergeAssistant: true,
      skipNarration: true,
      digestEarlier: true,
      recentFullTurns: 36,
      digestMaxChars: 300,
      protectLastAssistant: 36,
      lastN: "",
      codeMode: "keep",
      codeRecent: 6,
      codeLines: 24,
      trimEnabled: false,
      trimChars: 4000,
      trimMode: "head_tail",
      trimAssistantOnly: true,
    },
    balanced: {
      id: "balanced",
      label: "Balanced",
      description: "Seimbang harian: status card + ringkas awal + 18 turn terbaru & semua kode utuh",
      handoff: true,
      pinnedStatus: true,
      roleMode: "both",
      stripGenUi: true,
      collapseSandbox: true,
      mergeAssistant: true,
      skipNarration: true,
      digestEarlier: true,
      recentFullTurns: 18,
      digestMaxChars: 240,
      protectLastAssistant: 18,
      lastN: "",
      codeMode: "keep",
      codeRecent: 4,
      codeLines: 20,
      trimEnabled: false,
      trimChars: 3000,
      trimMode: "head_tail",
      trimAssistantOnly: true,
    },
    lower_balance: {
      id: "lower_balance",
      label: "Compact",
      description: "Ringkas terarah: status card + ringkas awal + 8 turn terbaru utuh, kode 2 turn terakhir",
      handoff: true,
      pinnedStatus: true,
      roleMode: "both",
      stripGenUi: true,
      collapseSandbox: true,
      mergeAssistant: true,
      skipNarration: true,
      digestEarlier: true,
      recentFullTurns: 8,
      digestMaxChars: 200,
      protectLastAssistant: 8,
      lastN: "",
      codeMode: "recent",
      codeRecent: 2,
      codeLines: 18,
      trimEnabled: true,
      trimChars: 2000,
      trimMode: "head_tail",
      trimAssistantOnly: true,
    },
    ultra_compact: {
      id: "ultra_compact",
      label: "Brief",
      description: "Super ringkas siap lanjut: status card + ringkas awal + 4 turn (User+Assistant) & kode terbaru",
      handoff: true,
      pinnedStatus: true,
      roleMode: "both",
      stripGenUi: true,
      collapseSandbox: true,
      mergeAssistant: true,
      skipNarration: true,
      digestEarlier: true,
      recentFullTurns: 4,
      digestMaxChars: 160,
      protectLastAssistant: 4,
      lastN: "",
      codeMode: "recent",
      codeRecent: 1,
      codeLines: 14,
      trimEnabled: true,
      trimChars: 1500,
      trimMode: "head_tail",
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

  // ── src/core/settings.js ──
  const SETTINGS_STORAGE_KEY = "cge_ui_settings_v1";
  function loadSettings(storage) {
    try {
      const store =
        storage !== undefined
          ? storage
          : typeof localStorage !== "undefined"
            ? localStorage
            : null;
      if (!store) return null;
      const raw = store.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : null;
    } catch {
      return null;
    }
  }
  function saveSettings(settings, storage) {
    try {
      const store =
        storage !== undefined
          ? storage
          : typeof localStorage !== "undefined"
            ? localStorage
            : null;
      if (!store || !settings || typeof settings !== "object") return false;
      store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      return true;
    } catch {
      return false;
    }
  }
  function clearSettings(storage) {
    try {
      const store =
        storage !== undefined
          ? storage
          : typeof localStorage !== "undefined"
            ? localStorage
            : null;
      if (!store) return false;
      store.removeItem(SETTINGS_STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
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
      labelTokenBudget: "Target budget token (Fit to Limit):",
      budgetOff: "Mati (ikuti preset/manual)",
      labelDedupeCode: "Ringkas blok kode lama yang sudah diperbarui (superseded)",
      budgetTag: (tok, met) => (met ? `budget ≤${tok}` : `budget >${tok} (batas maks)`),
      labelHandoffTemplate: "Template pengantar:",
      tplGeneral: "Handoff Umum",
      tplContinueCoding: "Lanjutkan Coding",
      tplDebugAudit: "Debug / Audit",
      tplWriteDocs: "Tulis Dokumentasi",
      tplExecSummary: "Ringkasan Eksekutif",
      labelRedact: "Sensor API Key, Token & Email (Redactor)",
      advancedSummary: "Pengaturan Lanjutan (Advanced)",
      sectionTwoZone: "Handoff Dua Zona (Inti Awal + Detail Terbaru)",
      labelDigestEarlier: "Ringkas konteks awal menjadi kesimpulan saja",
      labelPinnedStatus: "Sematkan Status Checkpoint Utama di atas transkrip",
      labelRecentFullTurns: "Jumlah turn terbaru (detail penuh):",
      labelDigestMaxChars: "Batas karakter per ringkasan turn awal:",
      sectionOptimize: "Pembersihan & Filter Konteks",
      labelRoleMode: "Filter peran (role):",
      roleBoth: "User + Assistant",
      roleAssistantOnly: "Khusus Assistant (hapus pesan User)",
      labelStripGenUi: "Hapus markup GenUI/JSX & SVG (zero-loss)",
      labelCollapseSandbox: "Ringkas tautan sandbox:/ yang sudah mati",
      labelMergeAssistant: "Gabung node Assistant berurutan menjadi 1 turn",
      labelSkipNarration: "Lewati narasi progres antara (\"Saya akan...\")",
      labelProtectLast: "Lindungi M jawaban Assistant terakhir dari pemotongan:",
      labelLastN: "Batasi total N turn terakhir:",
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
      sectionSplit: "Auto-Split Multi-Part (Chunking)",
      labelSplitMaxChars: "Batas karakter per bagian:",
      labelSplitPinStatus: "Sematkan Status Card di setiap bagian (Part 2..N)",
      btnResetSettings: "Reset Default",
      settingsResetDone: "Pengaturan direset",
      btnDownloadZipParts: (n) => `Download ZIP (${n} bagian)`,
      statSplitParts: (n) => ` · ${n} bagian`,
          labelCustomRedact: "Kata/pola kustom untuk disensor (pisah koma/baris baru):",
      customRedactPlaceholder: "Contoh: nama-klien, domain-internal.local",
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
      statLine: (cnt, tot, chars, toks) => `${cnt} turn (dari ${tot} node) · ${chars} karakter · ~${toks} token`,
      statSaved: (pct, rawToks) => ` (hemat ${pct}% dari ~${rawToks})`,
      statOverhead: (diffChars) => ` (+${diffChars} kar header/status card)`,
      statWithinTierLimit: (cnt, limit) => `semua ${cnt} turn di bawah batas tier (${limit}) — belum diringkas`,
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
      labelTokenBudget: "Target token budget (Fit to Limit):",
      budgetOff: "Off (follow preset/manual)",
      labelDedupeCode: "Collapse superseded code blocks (keep latest)",
      budgetTag: (tok, met) => (met ? `budget ≤${tok}` : `budget >${tok} (max trimmed)`),
      labelHandoffTemplate: "Handoff template:",
      tplGeneral: "General Handoff",
      tplContinueCoding: "Continue Coding",
      tplDebugAudit: "Debug / Audit",
      tplWriteDocs: "Write Docs",
      tplExecSummary: "Executive Summary",
      labelRedact: "Redact API Keys, Tokens & Emails",
      advancedSummary: "Advanced Settings",
      sectionTwoZone: "Two-Zone Handoff (Digest Earlier + Full Recent)",
      labelDigestEarlier: "Digest earlier context into key conclusions only",
      labelPinnedStatus: "Pin a Checkpoint Status Card above the transcript",
      labelRecentFullTurns: "Recent turns to keep in full depth:",
      labelDigestMaxChars: "Max chars per earlier turn digest:",
      sectionOptimize: "Cleanup & Context Filters",
      labelRoleMode: "Role filter:",
      roleBoth: "User + Assistant",
      roleAssistantOnly: "Assistant only (omit User messages)",
      labelStripGenUi: "Strip GenUI/JSX & SVG markup (zero-loss)",
      labelCollapseSandbox: "Collapse dead sandbox:/ links",
      labelMergeAssistant: "Merge consecutive Assistant nodes into 1 turn",
      labelSkipNarration: "Skip intermediate progress narration (\"I'll...\")",
      labelProtectLast: "Protect last M Assistant replies from trimming:",
      labelLastN: "Keep last N merged turns:",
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
      sectionSplit: "Auto-Split Multi-Part (Chunking)",
      labelSplitMaxChars: "Max chars per part:",
      labelSplitPinStatus: "Pin Status Card on every part (Part 2..N)",
      btnResetSettings: "Reset Defaults",
      settingsResetDone: "Defaults restored",
      btnDownloadZipParts: (n) => `Download ZIP (${n} parts)`,
      statSplitParts: (n) => ` · ${n} parts`,
          labelCustomRedact: "Custom terms to redact (comma/newline separated):",
      customRedactPlaceholder: "Example: client-name, internal.local",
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
      statLine: (cnt, tot, chars, toks) => `${cnt} turns (from ${tot} nodes) · ${chars} chars · ~${toks} tokens`,
      statSaved: (pct, rawToks) => ` (saved ${pct}% from ~${rawToks})`,
      statOverhead: (diffChars) => ` (+${diffChars} chars header/status card)`,
      statWithinTierLimit: (cnt, limit) => `all ${cnt} turns within tier limit (${limit}) — none digested`,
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

  const CODE_FILE_HEADER_RE = /^(?:\/\/|#|<!--)\s*([\w./-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|sh|ps1|json|md|yml|yaml|css|html|sql|go|rs|java))\b/i;
  const CODE_SIG_RE = /^\s*(?:export\s+)?(?:async\s+)?(?:function\s+([A-Za-z_][\w$]*)|class\s+([A-Za-z_][\w$]*)|def\s+([A-Za-z_][\w]*))/;
  function getCodeBlockIdentity(seg) {
    if (!seg || seg.type !== "code" || !Array.isArray(seg.codeLines)) return null;
    const nonEmpty = seg.codeLines.map((l) => l.trim()).filter(Boolean);
    if (!nonEmpty.length) return null;

    // 1) Explicit file path in first 2 lines comment
    for (let i = 0; i < Math.min(2, nonEmpty.length); i++) {
      const m = nonEmpty[i].match(CODE_FILE_HEADER_RE);
      if (m) return `file:${m[1].toLowerCase()}`;
    }

    // 2) Function/class declaration signature on first meaningful line
    for (let i = 0; i < Math.min(3, nonEmpty.length); i++) {
      const m = nonEmpty[i].match(CODE_SIG_RE);
      if (m) {
        const sym = m[1] || m[2] || m[3];
        return `sym:${(seg.lang || "code").toLowerCase()}:${sym}`;
      }
    }

    return null;
  }
  function applySupersededCodeDedupe(parsedMessages, options = {}) {
    const isEn = options.lang === "en";
    const latestMap = new Map();

    // Pass 1: record the latest turn index containing each code identity
    parsedMessages.forEach((msg, msgIdx) => {
      (msg.segments || []).forEach((seg) => {
        const id = getCodeBlockIdentity(seg);
        if (id) latestMap.set(id, msgIdx);
      });
    });

    // Pass 2: replace earlier occurrences with concise superseded placeholder
    let superseded = 0;
    const updated = parsedMessages.map((msg, msgIdx) => {
      const nextSegs = (msg.segments || []).map((seg) => {
        const id = getCodeBlockIdentity(seg);
        if (!id) return seg;
        const latestIdx = latestMap.get(id);
        if (latestIdx !== undefined && latestIdx > msgIdx) {
          superseded++;
          const langLabel = seg.lang || (isEn ? "code" : "kode");
          const laterTurn = latestIdx + 1;
          const placeholder = isEn
            ? `[Superseded code: ${langLabel} (${seg.lineCount} lines) — updated in recent turn #${laterTurn}]`
            : `[Kode diperbarui: ${langLabel} (${seg.lineCount} baris) — digantikan di turn #${laterTurn}]`;
          return {
            type: "text",
            content: placeholder,
            superseded: true,
          };
        }
        return seg;
      });
      return { ...msg, segments: nextSegs };
    });

    return { parsedMessages: updated, superseded };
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

  // ── src/core/context-optimizer.js ──
  const GENUI_TAG_NAMES = new Set([
    // lowercase layout & UI tags
    "row",
    "col",
    "column",
    "box",
    "card",
    "grid",
    "grid-item",
    "stack",
    "hstack",
    "vstack",
    "flex",
    "panel",
    "section",
    "header",
    "footer",
    "text",
    "title",
    "subtitle",
    "caption",
    "label",
    "badge",
    "bar",
    "pill",
    "chip",
    "tag",
    "button",
    "checkbox",
    "radio",
    "switch",
    "input",
    "select",
    "option",
    "spacer",
    "divider",
    "icon",
    "avatar",
    "spinner",
    "skeleton",
    "progress",
    "tooltip",
    "popover",
    "modal",
    "dialog",
    "drawer",
    "tabs",
    "tab",
    "accordion",
    "collapse",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "td",
    "th",
    // PascalCase GenUI component tags
    "asyncimage",
    "chart",
    "image",
    "link",
    "cite",
    "citation",
    "metric",
    "kpi",
    "barchart",
    "linechart",
    "piechart",
    "sparkline",
    "progressbar",
    "callout",
    "alert",
    "status",
  ]);

  const GENUI_CTRL_PREFIX_RE =
    /^\{(?:#(?:each|if|await|key)\b|:(?:else|then|catch)\b|\/(?:each|if|await|key)\b|@(?:body|html|const|debug)\b)/;

  const GENUI_TEMPLATE_IDENT_RE =
    /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*|\[\d+\]|\([^)]*\))+$/;
  const GENUI_TEMPLATE_CALL_RE =
    /^\([^)]+\)(?:\.[A-Za-z_$][\w$]*|\([^)]*\))+$/;
  const GENUI_BARE_IDENT_RE = /^[A-Za-z_$][\w$]*$/;
  const GENUI_ORPHAN_SUFFIX_RE =
    /^(?:[\s/×x•·:,—–-]+|%\s*(?:dari\s+budget|of\s+budget)?|\/\d+(?:\s*PASS)?|s|ms|detik|sec|min|px|kb|mb|gb)?$/i;

  const INLINE_SVG_RE = /<svg\b[^>]*>[\s\S]*?<\/svg>/gi;
  const SANDBOX_LINK_RE = /\[([^\]]+)\]\(sandbox:\/[^)]+\)/g;

  const NARRATION_START_RE =
    /^(?:saya akan|aku akan|mari kita|saya sedang|sedang (?:memeriksa|mengecek|menganalisis|membaca|memproses|mencari|menyiapkan|membuat|memperbarui)|sekarang saya akan|baik,? saya akan|oke,? saya akan|langkah berikutnya|i['’]?ll\b|i will\b|let me\b|i am (?:going to|checking|analyzing|reading|updating|searching|preparing|reviewing)|checking\b|searching\b|analyzing\b|reading\b|updating\b|now i['’]?ll\b|next,? i['’]?ll\b|sure,? let me\b|got it[.,!]? (?:i['’]?ll|let me)\b)/i;

  const CONCLUSION_LINE_RE =
    /^(?:#{1,6}\s*)?(?:\*\*)?(?:kesimpulan|ringkasan|inti|hasil|rekomendasi|keputusan|solusi|status|tl;?dr|conclusion|summary|key takeaway|takeaway|result|decision|recommendation|fix|final answer|bottom line|selesai|berhasil|done)\b/i;

  const STATUS_SIGNAL_RE =
    /\b(?:PASS|FAIL|FAILED|BLOCKED|PENDING|DONE|APPROVED|REJECTED|MERGED|RELEASE|IMPLEMENTED|NOT\s+CONFIRMED|NOT\s+VERIFIED|selesai|lulus|gagal|ditutup|diterima|ditolak|keputusan|kesimpulan|rekomendasi|berhasil|diperbaiki|aman)\b/i;

  const STRONG_GATE_RE =
    /\b(?:PASS|FAIL|FAILED|BLOCKED|PENDING|APPROVED|REJECTED|NOT\s+CONFIRMED|NOT\s+VERIFIED)\b/;

  const METRIC_SIGNAL_RE =
    /\b\d+\s*\/\s*\d+\b|\b\d+(?:[.,]\d+)?%|\b\d+\s+(?:tes|tests|file|files|entri|temuan|gagal|failed|skipped|passed|karakter|token|node|turn)\b/i;

  const VERSION_SIGNAL_RE = /\b(?:RC\d+(?:\.\d+)?|v\d+\.\d+(?:\.\d+)?|SHA-256|FPR\d+(?:\.\d+)?|FRQ\d+(?:\.\d+)?)\b/i;
  const VERSION_TOKEN_GLOBAL_RE = /\b(?:RC\d+(?:\.\d+)?|v\d+\.\d+(?:\.\d+)?)\b/g;
  const SHA256_TOKEN_RE = /\b[a-f0-9]{16,64}\b/gi;

  const TABLE_LINE_RE = /^\|.*\|$/;
  const SANDBOX_ONLY_LINE_RE =
    /^(?:[-*•]\s*)?(?:\[[^\]]*\]\(sandbox:\/[^)]+\)|(?:download|unduh)\s+[^.!?\n]{1,80}\s*\[sandbox\])\s*$/i;
  const DOWNLOAD_SANDBOX_TRAIL_RE = /\s*(?:[—–-]\s*)?(?:download|unduh)\s+[^.!?\n]{1,80}\s*\[sandbox\]\s*$/gi;

  function skipQuotedString(src, startIdx, quote) {
    let i = startIdx + 1;
    while (i < src.length) {
      const ch = src[i];
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === quote) return i + 1;
      i++;
    }
    return src.length;
  }

  function skipBalancedBraces(src, startIdx) {
    if (src[startIdx] !== "{") return -1;
    let depth = 1;
    let i = startIdx + 1;
    while (i < src.length && depth > 0) {
      const ch = src[i];
      if (ch === '"' || ch === "'" || ch === "`") {
        i = skipQuotedString(src, i, ch);
        continue;
      }
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      i++;
    }
    return depth === 0 ? i : -1;
  }

  function stripBalancedControlBlocks(src) {
    let out = "";
    let i = 0;
    while (i < src.length) {
      if (src[i] === "{" && GENUI_CTRL_PREFIX_RE.test(src.slice(i, i + 20))) {
        const end = skipBalancedBraces(src, i);
        if (end !== -1) {
          i = end;
          continue;
        }
      }
      out += src[i];
      i++;
    }
    return out;
  }

  function readTagNameAt(src, ltIdx) {
    let i = ltIdx + 1;
    if (src[i] === "/") i++;
    const start = i;
    while (i < src.length && /[A-Za-z0-9-]/.test(src[i])) i++;
    if (i === start) return null;
    const next = src[i];
    if (next && !/[\s/>]/.test(next)) return null;
    return { name: src.slice(start, i).toLowerCase(), afterName: i };
  }

  function findTagEnd(src, startIdx) {
    let i = startIdx;
    while (i < src.length) {
      const ch = src[i];
      if (ch === '"' || ch === "'" || ch === "`") {
        i = skipQuotedString(src, i, ch);
        continue;
      }
      if (ch === "{") {
        const end = skipBalancedBraces(src, i);
        if (end !== -1) {
          i = end;
          continue;
        }
      }
      if (ch === ">") {
        return i + 1;
      }
      i++;
    }
    return -1;
  }

  function stripGenUiTags(src) {
    let out = "";
    let i = 0;
    while (i < src.length) {
      if (src[i] === "<") {
        const info = readTagNameAt(src, i);
        if (info && GENUI_TAG_NAMES.has(info.name)) {
          const end = findTagEnd(src, info.afterName);
          if (end !== -1) {
            const prevCh = out.length ? out[out.length - 1] : "";
            const nextCh = end < src.length ? src[end] : "";
            if (/[A-Za-z0-9]/.test(prevCh) && /[A-Za-z0-9]/.test(nextCh)) {
              out += " ";
            }
            i = end;
            continue;
          }
        }
      }
      out += src[i];
      i++;
    }
    return out;
  }

  function isTemplateInterpolationInner(inner) {
    const t = inner.trim();
    if (!t || t.includes("\n")) return false;
    if (/\bGenUI\./.test(t)) return true;
    if (/=>/.test(t) && /["'`]/.test(t)) return true;
    if (/\?[ \t]*["'][^"']+["'][ \t]*:[ \t]*["'][^"']+["']/.test(t)) return true;
    if (GENUI_TEMPLATE_IDENT_RE.test(t)) return true;
    if (GENUI_TEMPLATE_CALL_RE.test(t)) return true;
    return false;
  }

  function stripGenUiInlineExpressions(src) {
    const lines = src.split("\n");
    const outLines = [];

    for (const line of lines) {
      if (!line.includes("{") || !line.includes("}")) {
        outLines.push(line);
        continue;
      }

      // Fast check: bare single-identifier template line such as "{gate}", "{item}", "{check}"
      const trimmed = line.trim();
      const singleBareMatch = /^\{([A-Za-z_$][\w$]*)\}$/.exec(trimmed);
      if (singleBareMatch && GENUI_BARE_IDENT_RE.test(singleBareMatch[1])) {
        continue;
      }

      let rebuilt = "";
      let i = 0;
      let strippedAny = false;
      while (i < line.length) {
        if (line[i] === "{") {
          const end = skipBalancedBraces(line, i);
          if (end !== -1) {
            const inner = line.slice(i + 1, end - 1);
            if (isTemplateInterpolationInner(inner)) {
              strippedAny = true;
              i = end;
              continue;
            }
          }
        }
        rebuilt += line[i];
        i++;
      }

      if (strippedAny && GENUI_ORPHAN_SUFFIX_RE.test(rebuilt.trim())) {
        continue;
      }
      outLines.push(rebuilt);
    }

    return outLines.join("\n");
  }

  function stripGenUiPlainText(text, collapseSandboxLinks = false) {
    let out = String(text || "");
    out = out.replace(INLINE_SVG_RE, "");
    out = stripBalancedControlBlocks(out);
    out = stripGenUiTags(out);
    out = stripGenUiInlineExpressions(out);
    if (collapseSandboxLinks) {
      out = out.replace(SANDBOX_LINK_RE, "$1 [sandbox]");
    }
    out = out.replace(/[ \t]+\n/g, "\n");
    out = out.replace(/^[ \t]+(?=\S)/gm, (lead) => (lead.length >= 2 ? "" : lead));
    out = out.replace(/\n{3,}/g, "\n\n");
    return out;
  }
  function stripGenUiMarkup(text, options = {}) {
    const src = String(text || "");
    if (!src) return { text: "", removedChars: 0 };

    const collapseSandboxLinks = Boolean(options.collapseSandboxLinks);
    const segments = splitSegments(src);
    let removedChars = 0;

    const rebuilt = segments
      .map((seg) => {
        if (seg.type === "code") return seg.content;
        const cleaned = stripGenUiPlainText(seg.content, collapseSandboxLinks);
        const diff = seg.content.length - cleaned.length;
        if (diff > 0) removedChars += diff;
        return cleaned;
      })
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    return { text: rebuilt, removedChars };
  }
  function isIntermediateNarration(text) {
    const src = String(text || "").trim();
    if (!src) return true;
    if (src.length > 420) return false;
    if (/```|~~~/.test(src)) return false;
    if (/^#{1,3}\s+/m.test(src)) return false;
    if (NARRATION_START_RE.test(src)) return true;
    return false;
  }
  function mergeConsecutiveTurns(messages, options = {}) {
    const src = Array.isArray(messages) ? messages : [];
    const mergeAssistant = options.mergeAssistant !== false;
    const skipNarration = Boolean(options.skipNarration);

    if (!src.length) {
      return { turns: [], skippedNarration: 0, mergedFromCount: 0 };
    }

    let skippedNarration = 0;
    const turns = [];

    for (let i = 0; i < src.length; i++) {
      const msg = src[i];
      if (!msg) continue;

      if (!mergeAssistant || msg.role !== "assistant") {
        turns.push({ role: msg.role, text: String(msg.text || ""), nodeCount: 1 });
        continue;
      }

      const group = [msg];
      while (i + 1 < src.length && src[i + 1]?.role === "assistant") {
        i++;
        group.push(src[i]);
      }

      let kept = group;
      if (skipNarration && group.length > 1) {
        const substantive = group.filter((m) => !isIntermediateNarration(m.text));
        if (substantive.length > 0) {
          skippedNarration += group.length - substantive.length;
          kept = substantive;
        } else {
          skippedNarration += group.length - 1;
          kept = [group[group.length - 1]];
        }
      }

      const combined = kept
        .map((m) => String(m.text || "").trim())
        .filter(Boolean)
        .join("\n\n");

      turns.push({
        role: "assistant",
        text: combined,
        nodeCount: group.length,
      });
    }

    return { turns, skippedNarration, mergedFromCount: src.length };
  }
  function applyRoleFilter(messages, roleMode = "both") {
    const src = Array.isArray(messages) ? messages : [];
    if (roleMode === "assistant_only") {
      return src.filter((m) => m.role === "assistant");
    }
    return src;
  }

  function cleanSingleLine(str) {
    return String(str || "")
      .replace(SANDBOX_LINK_RE, "$1 [sandbox]")
      .replace(DOWNLOAD_SANDBOX_TRAIL_RE, "")
      .replace(/\s+/g, " ")
      .replace(/^[-*•]\s+/, "")
      .replace(/^#{1,6}\s+/, "")
      .trim();
  }

  function isDigestNoiseLine(line) {
    const t = String(line || "").trim();
    if (!t) return true;
    if (/^---+$/.test(t)) return true;
    if (TABLE_LINE_RE.test(t)) return true;
    if (SANDBOX_ONLY_LINE_RE.test(t)) return true;
    if (/^\[sandbox\]$/i.test(t)) return true;
    return false;
  }

  function scoreDigestLine(clean) {
    if (!clean) return -100;
    let score = 0;
    if (NARRATION_START_RE.test(clean)) score -= 4;
    if (clean.length < 24 && !STATUS_SIGNAL_RE.test(clean) && !METRIC_SIGNAL_RE.test(clean)) {
      score -= 4;
    }
    if (/^(?:copy|salin)\s+(?:sha-256|checksum|hasil)/i.test(clean)) score -= 6;
    if (/^\d+\.\s+[A-Za-z ]{1,32}:?\s*$/.test(clean)) score -= 5;
    if (CONCLUSION_LINE_RE.test(clean)) {
      score += clean.length >= 25 ? 5 : 1;
    }
    if (STATUS_SIGNAL_RE.test(clean)) score += 3;
    if (METRIC_SIGNAL_RE.test(clean)) score += 2;
    if (VERSION_SIGNAL_RE.test(clean)) score += 1;
    if (clean.length >= 45 && clean.length <= 240) score += 2;
    return score;
  }

  function clipAtBoundary(str, maxChars) {
    const src = String(str || "").trim();
    if (src.length <= maxChars) return src;
    const slice = src.slice(0, maxChars);
    const sentenceEnd = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
    if (sentenceEnd >= Math.floor(maxChars * 0.55)) {
      return slice.slice(0, sentenceEnd + 1).trim();
    }
    const spaceIdx = slice.lastIndexOf(" ");
    if (spaceIdx >= Math.floor(maxChars * 0.6)) {
      return slice.slice(0, spaceIdx).trim() + "…";
    }
    return slice.trim() + "…";
  }
  function extractTurnDigest(text, maxChars = 200) {
    const raw = String(text || "").trim();
    if (!raw) return "";

    const budget = Math.max(60, parseInt(maxChars, 10) || 200);
    const segments = splitSegments(raw);
    const codeLangs = [];

    const textOnly = segments
      .map((seg) => {
        if (seg.type === "code") {
          codeLangs.push(seg.lang ? `${seg.lang} (${seg.lineCount}L)` : `${seg.lineCount}L`);
          return "";
        }
        return seg.content;
      })
      .join("\n")
      .trim();

    const rawLines = textOnly
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const nonNoise = rawLines
      .filter((l) => !isDigestNoiseLine(l))
      .map((l) => cleanSingleLine(l))
      .filter((l) => l && !SANDBOX_ONLY_LINE_RE.test(l));

    if (!nonNoise.length) {
      if (codeLangs.length) return `[Kode: ${codeLangs.slice(0, 3).join(", ")}]`;
      const fallback = rawLines.map(cleanSingleLine).find(Boolean);
      return fallback ? clipAtBoundary(fallback, budget) : "";
    }

    let pick = "";
    if (nonNoise.length === 1) {
      pick = nonNoise[0];
    } else {
      let bestIdx = 0;
      let bestScore = -Infinity;
      for (let i = 0; i < nonNoise.length; i++) {
        const s = scoreDigestLine(nonNoise[i]);
        if (s > bestScore) {
          bestScore = s;
          bestIdx = i;
        }
      }

      const bestLine = nonNoise[bestIdx];
      if (bestLine.length < 48 && bestIdx + 1 < nonNoise.length) {
        const next = nonNoise[bestIdx + 1];
        if (next && !NARRATION_START_RE.test(next)) {
          pick = `${bestLine} — ${next}`;
        } else {
          pick = bestLine;
        }
      } else if (bestScore <= 0 && nonNoise.length > 1) {
        const firstSubstantive = nonNoise.find((l) => !NARRATION_START_RE.test(l)) || nonNoise[0];
        const last = nonNoise[nonNoise.length - 1];
        if (firstSubstantive !== last && firstSubstantive.length + last.length > budget * 0.85) {
          const half = Math.max(40, Math.floor(budget * 0.5));
          pick = `${clipAtBoundary(firstSubstantive, half)} … ${clipAtBoundary(last, budget - half)}`;
        } else {
          pick = firstSubstantive;
        }
      } else {
        pick = bestLine;
      }
    }

    let result = clipAtBoundary(pick, budget);
    if (codeLangs.length) {
      result += ` [kode: ${codeLangs.slice(0, 2).join(", ")}${codeLangs.length > 2 ? ", +" + (codeLangs.length - 2) : ""}]`;
    }
    return result;
  }

  function sortVersionsForCard(versions) {
    const prefixOrder = [];
    const groups = new Map();
    for (const v of versions) {
      const m = String(v).match(/^([A-Za-z]+)(.*)$/);
      const prefix = m ? m[1].toUpperCase() : "";
      if (!groups.has(prefix)) {
        prefixOrder.push(prefix);
        groups.set(prefix, []);
      }
      groups.get(prefix).push(v);
    }
    const parseNums = (s) => (String(s).match(/\d+/g) || []).map(Number);
    const sorted = [];
    for (const prefix of prefixOrder) {
      const list = groups.get(prefix).slice().sort((a, b) => {
        const na = parseNums(a);
        const nb = parseNums(b);
        const len = Math.max(na.length, nb.length);
        for (let k = 0; k < len; k++) {
          const diff = (nb[k] || 0) - (na[k] || 0);
          if (diff !== 0) return diff;
        }
        return String(b).localeCompare(String(a));
      });
      sorted.push(...list);
    }
    return sorted;
  }

  const CONSTRAINT_RE =
    /\b(jangan\s+(?:ubah|pernah|hapus|tambah|mengubah|sentuh)|wajib|harus|tidak\s+boleh|tanpa\s+dependency|zero[-\s]dependency|zero\s+external|do\s+not\s+(?:modify|touch|change|add|delete)|must\s+not|never\s+(?:modify|touch|change|add|delete)|keep\s+.+\s+intact)\b/i;
  const ACTIVE_FILE_RE =
    /`?((?:src|scripts|tests|docs|upstream|dist)\/[\w./-]+\.(?:js|mjs|cjs|ts|tsx|jsx|py|md|json|yml|yaml|css|html|sh|ps1)|(?:README(?:\.id)?\.md|CHANGELOG\.md|CREDITS\.md|package\.json|CONTRIBUTING\.md))`?/gi;
  function buildPinnedStatusCard(turns, options = {}) {
    const src = Array.isArray(turns) ? turns : [];
    if (!src.length) return { markdown: "", statusCount: 0, versionCount: 0 };

    const isEn = options.lang === "en";
    const maxGates = Math.max(1, parseInt(options.maxGates, 10) || 4);
    const maxVersions = Math.max(1, parseInt(options.maxVersions, 10) || 5);

    const assistantTurns = src.filter((t) => t && t.role === "assistant" && String(t.text || "").trim());
    const scanPool = assistantTurns.length ? assistantTurns : src;

    const gateLines = [];
    const seenGates = new Set();
    const versions = [];
    const seenVersions = new Set();
    const constraints = [];
    const seenConstraints = new Set();
    const activeFiles = [];
    const seenFiles = new Set();
    let latestSha = "";

    const maxConstraints = Math.max(1, parseInt(options.maxConstraints, 10) || 4);
    const maxFiles = Math.max(1, parseInt(options.maxFiles, 10) || 6);

    // Extract standing constraints and active files across the full branch (newest -> oldest)
    for (let i = src.length - 1; i >= 0; i--) {
      const raw = String(src[i]?.text || "");
      const segments = splitSegments(raw);
      const plain = segments
        .filter((s) => s.type !== "code")
        .map((s) => s.content)
        .join("\n");

      if (activeFiles.length < maxFiles) {
        const fMatches = plain.match(ACTIVE_FILE_RE) || [];
        for (const fm of fMatches) {
          const cleaned = fm.replace(/`/g, "").trim();
          const key = cleaned.toLowerCase();
          if (cleaned && !seenFiles.has(key) && activeFiles.length < maxFiles) {
            seenFiles.add(key);
            activeFiles.push(cleaned);
          }
        }
      }

      if (constraints.length < maxConstraints) {
        const lines = plain.split("\n");
        for (const lnRaw of lines) {
          const ln = lnRaw.trim();
          if (!ln || isDigestNoiseLine(ln)) continue;
          if (!CONSTRAINT_RE.test(ln)) continue;
          const clean = cleanSingleLine(ln);
          if (clean.length < 14) continue;
          const key = clean.toLowerCase().slice(0, 72);
          if (seenConstraints.has(key)) continue;
          seenConstraints.add(key);
          constraints.push(clipAtBoundary(clean, 140));
          if (constraints.length >= maxConstraints) break;
        }
      }

      if (activeFiles.length >= maxFiles && constraints.length >= maxConstraints) break;
    }

    // Walk newest -> oldest so the latest state wins.
    for (let i = scanPool.length - 1; i >= 0; i--) {
      const raw = String(scanPool[i].text || "");
      const segments = splitSegments(raw);
      const plain = segments
        .filter((s) => s.type !== "code")
        .map((s) => s.content)
        .join("\n");

      const vMatches = plain.match(VERSION_TOKEN_GLOBAL_RE) || [];
      for (const v of vMatches) {
        if (!seenVersions.has(v) && versions.length < maxVersions) {
          seenVersions.add(v);
          versions.push(v);
        }
      }

      if (!latestSha && /SHA-256/i.test(plain)) {
        const shaMatches = plain.match(SHA256_TOKEN_RE) || [];
        if (shaMatches.length) {
          latestSha = shaMatches[0].slice(0, 16) + "…";
        }
      }

      if (gateLines.length < maxGates) {
        const lines = plain.split("\n");
        for (let j = lines.length - 1; j >= 0; j--) {
          const ln = lines[j].trim();
          if (!ln || isDigestNoiseLine(ln)) continue;
          if (!STRONG_GATE_RE.test(ln)) continue;
          const clean = cleanSingleLine(ln);
          if (clean.length < 12) continue;
          const key = clean.toLowerCase().slice(0, 80);
          if (seenGates.has(key)) continue;
          seenGates.add(key);
          gateLines.push(clipAtBoundary(clean, 150));
          if (gateLines.length >= maxGates) break;
        }
      }

      if (gateLines.length >= maxGates && versions.length >= maxVersions && latestSha) {
        break;
      }
    }

    const lastAssistant = assistantTurns[assistantTurns.length - 1];
    let latestCheckpoint = lastAssistant ? extractTurnDigest(lastAssistant.text, 180) : "";
    if (lastAssistant && latestCheckpoint) {
      const headingMatch = String(lastAssistant.text || "").match(/^#{1,3}\s+([^\n]{6,80})$/m);
      if (headingMatch) {
        const hClean = cleanSingleLine(headingMatch[1]);
        if (hClean && !latestCheckpoint.toLowerCase().includes(hClean.toLowerCase().slice(0, 18))) {
          latestCheckpoint = `${hClean} — ${latestCheckpoint}`;
        }
      }
    }

    if (!gateLines.length && !versions.length && !latestCheckpoint && !constraints.length && !activeFiles.length) {
      return { markdown: "", statusCount: 0, versionCount: 0, constraintCount: 0, activeFileCount: 0 };
    }

    const rows = [];
    if (versions.length || latestSha) {
      const label = isEn ? "Versions / Hashes" : "Versi / Hash";
      const items = sortVersionsForCard(versions);
      if (latestSha) items.push(`SHA-256: \`${latestSha}\``);
      rows.push(`- **${label}:** ${items.join(" · ")}`);
    }
    if (latestCheckpoint) {
      rows.push(
        isEn
          ? `- **Latest checkpoint:** ${latestCheckpoint}`
          : `- **Checkpoint terakhir:** ${latestCheckpoint}`
      );
    }
    if (gateLines.length) {
      rows.push(
        isEn ? "- **Recent status / gates:**" : "- **Status / gate terbaru:**"
      );
      gateLines.forEach((g) => rows.push(`  - ${g}`));
    }
    if (constraints.length) {
      rows.push(
        isEn ? "- **Standing constraints:**" : "- **Aturan tetap / batasan:**"
      );
      constraints.forEach((c) => rows.push(`  - ${c}`));
    }
    if (activeFiles.length) {
      const label = isEn ? "Key files" : "File aktif";
      rows.push(`- **${label}:** ${activeFiles.map((f) => `\`${f}\``).join(" · ")}`);
    }

    const heading = isEn ? "## Pinned Checkpoint Status" : "## Status Checkpoint Utama";
    return {
      markdown: `${heading}\n\n${rows.join("\n")}`,
      statusCount: gateLines.length,
      versionCount: versions.length,
      constraintCount: constraints.length,
      activeFileCount: activeFiles.length,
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

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function parseCustomRedactTerms(raw) {
    if (!raw) return [];
    const items = Array.isArray(raw) ? raw : String(raw).split(/[\n,]+/);
    const seen = new Set();
    const out = [];
    for (const item of items) {
      const clean = String(item || "").trim();
      if (clean.length < 2) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    }
    return out.sort((a, b) => b.length - a.length);
  }
  function redactSensitiveText(text, options = {}) {
    const src = String(text || "");
    if (!options.enabled) {
      return {
        text: src,
        count: 0,
        counts: { apiKeys: 0, tokens: 0, envSecrets: 0, emails: 0, custom: 0 },
      };
    }

    const redactEmails = options.redactEmails !== false;
    const redactSecrets = options.redactSecrets !== false;
    const customTerms = parseCustomRedactTerms(options.customTerms);

    const counts = { apiKeys: 0, tokens: 0, envSecrets: 0, emails: 0, custom: 0 };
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

    for (const term of customTerms) {
      const re = new RegExp(escapeRegExp(term), "gi");
      out = out.replace(re, () => {
        counts.custom++;
        return "[REDACTED_CUSTOM]";
      });
    }

    const count = counts.apiKeys + counts.tokens + counts.envSecrets + counts.emails + counts.custom;
    return { text: out, count, counts };
  }

  // ── src/core/markdown.js ──
  const HANDOFF_TEMPLATES = [
    "general",
    "continue_coding",
    "debug_audit",
    "write_docs",
    "exec_summary",
  ];
  function buildHandoffPreamble(templateId, { isEn = false, trimmedMsgs = 0, hasFilters = false } = {}) {
    const tpl = HANDOFF_TEMPLATES.includes(templateId) ? templateId : "general";

    const enBodies = {
      general: trimmedMsgs > 0
        ? "Use it as primary context. Earlier turns are condensed into key conclusions; some long recent turns were trimmed to fit the manual limit. Do not repeat the whole transcript—briefly confirm you understand, then continue with the next instruction."
        : "Use it as primary context. Earlier turns are condensed into key conclusions; the latest turns preserve full detail. Do not repeat the whole transcript—briefly confirm you understand, then continue with the next instruction.",
      continue_coding:
        "Continue coding from the exact latest state above. Preserve established architecture, file names, invariants, and test expectations. Do not rewrite untouched code—briefly confirm the active state, then implement or propose the next targeted change.",
      debug_audit:
        "Audit the transcript above as a debugger/reviewer. Focus on root causes, regressions, failing checks, and edge cases. Do not restate resolved history—briefly confirm the open issue(s), then present prioritized findings or a targeted fix.",
      write_docs:
        "Draft or update documentation strictly grounded in the facts, versions, and terminology above. Do not invent unverified claims or omit active constraints—briefly confirm scope and tone, then produce clean documentation.",
      exec_summary:
        "Provide a concise executive summary grounded in the transcript above: current status, key decisions made, trade-offs, open blockers, and immediate next actions. Skip low-level transcript chatter.",
    };

    const idBodies = {
      general: trimmedMsgs > 0
        ? "Gunakan isi di bawah sebagai konteks utama. Konteks awal diringkas menjadi inti kesimpulan, sementara sebagian turn terbaru yang sangat panjang dipotong sesuai batas manual. Jangan mengulang seluruh isi—konfirmasi singkat bahwa konteks sudah dipahami, lalu lanjutkan sesuai instruksi berikutnya."
        : "Gunakan isi di bawah sebagai konteks utama. Konteks awal diringkas menjadi inti kesimpulan, sementara beberapa turn terbaru dijaga detail penuh. Jangan mengulang seluruh isi—konfirmasi singkat bahwa konteks sudah dipahami, lalu lanjutkan sesuai instruksi berikutnya.",
      continue_coding:
        "Lanjutkan pengembangan kode dari status terbaru di atas. Jaga arsitektur, nama file, batasan (invariants), dan ekspektasi tes yang sudah disepakati. Jangan menulis ulang bagian yang tidak perlu diubah—konfirmasi singkat status aktif, lalu berikan perubahan atau patch berikutnya.",
      debug_audit:
        "Audit transkrip di atas sebagai debugger/reviewer. Fokus pada akar masalah, regresi, tes yang gagal, dan kasus tepi (edge cases). Jangan mengulang riwayat yang sudah selesai—konfirmasi singkat masalah terbuka, lalu sajikan temuan berprioritas atau perbaikan terarah.",
      write_docs:
        "Susun atau perbarui dokumentasi berdasarkan fakta, versi, dan istilah yang tertera di atas. Jangan mengarang klaim yang belum terverifikasi atau menghilangkan batasan penting—konfirmasi singkat ruang lingkup, lalu tulis dokumentasi yang rapi.",
      exec_summary:
        "Berikan ringkasan eksekutif singkat berdasarkan transkrip di atas: status terkini, keputusan utama, trade-off, blocker yang masih terbuka, dan langkah tindak lanjut berikutnya.",
    };

    const lines = isEn
      ? [
          "Below is the previous conversation history being continued in a new session due to a context limit.",
          enBodies[tpl],
          ...(hasFilters
            ? ["Note: markup, older turns, code blocks, or sensitive tokens were intentionally filtered/redacted."]
            : []),
          "",
          "---",
          "",
        ]
      : [
          "Berikut adalah riwayat percakapan sebelumnya yang dilanjutkan ke sesi baru karena batas limit tercapai.",
          idBodies[tpl],
          ...(hasFilters
            ? ["Catatan: sebagian markup UI, konteks awal, blok kode, atau data sensitif telah diringkas/disensor sengaja demi efisiensi token & menjaga privasi."]
            : []),
          "",
          "---",
          "",
        ];

    return lines.join("\n");
  }

  function parseNonNegInt(val, fallback) {
    const n = parseInt(val, 10);
    return Number.isNaN(n) ? fallback : Math.max(0, n);
  }
  function buildMarkdown(meta, allMessages, options = {}, applyFilters = true) {
    const title = meta?.title || "Untitled";
    const dateStr = meta?.dateStr || "-";
    const isEn = options?.lang === "en";
    const rawNodeCount = Array.isArray(allMessages) ? allMessages.length : 0;

    const stripGenUi = applyFilters && Boolean(options?.stripGenUi);
    const collapseSandbox = applyFilters && Boolean(options?.collapseSandbox);
    const mergeAssistant = applyFilters && Boolean(options?.mergeAssistant);
    const skipNarration = applyFilters && Boolean(options?.skipNarration);
    const roleMode = applyFilters ? options?.roleMode || "both" : "both";
    const digestEarlier = applyFilters && Boolean(options?.digestEarlier);
    const pinnedStatus = applyFilters && Boolean(options?.pinnedStatus);
    const recentFullTurns = parseNonNegInt(options?.recentFullTurns, 0);
    const digestMaxChars = Math.max(60, parseNonNegInt(options?.digestMaxChars, 200));
    const protectLastAssistant = parseNonNegInt(options?.protectLastAssistant, 0);

    const redactEnabled = applyFilters && Boolean(options?.redactEnabled);
    const customTerms = options?.customRedactTerms || "";

    let genUiRemovedChars = 0;
    const cleanedMessages = (allMessages || []).map((m) => {
      if (!stripGenUi && !collapseSandbox) {
        return { role: m.role, text: String(m.text || "") };
      }
      const res = stripGenUiMarkup(m.text, { collapseSandboxLinks: collapseSandbox });
      genUiRemovedChars += res.removedChars;
      return { role: m.role, text: res.text };
    });

    const merged = mergeConsecutiveTurns(cleanedMessages, {
      mergeAssistant,
      skipNarration,
    });
    const roleFiltered = applyRoleFilter(merged.turns, roleMode);
    const mergedTurnCount = roleFiltered.length;

    const keepLast = parseInt(options?.lastN, 10);
    const selected = keepLast > 0 ? roleFiltered.slice(-keepLast) : roleFiltered;
    const isTruncatedCount = keepLast > 0 && keepLast < roleFiltered.length;

    // Two-Zone Split: early turns -> compact extractive digest, recent turns -> full depth
    let earlyTurns = [];
    let recentTurns = selected;
    if (digestEarlier && recentFullTurns > 0 && selected.length > recentFullTurns) {
      const splitIdx = selected.length - recentFullTurns;
      earlyTurns = selected.slice(0, splitIdx);
      recentTurns = selected.slice(splitIdx);
    }

    const codeMode = applyFilters ? options?.codeMode || "keep" : "keep";
    const keepRecentCode = parseNonNegInt(options?.codeRecent, 2);
    const maxCodeLines = Math.max(2, parseNonNegInt(options?.codeLines, 20));

    const trimEnabled = applyFilters && Boolean(options?.trimEnabled);
    const trimMaxChars = Math.max(100, parseNonNegInt(options?.trimChars, 1500));
    const trimMode = options?.trimMode || "head_tail";
    const trimAssistantOnly = Boolean(options?.trimAssistantOnly);

    let removedCode = 0;
    let truncatedCode = 0;
    let trimmedMsgs = 0;
    let redactedCount = 0;

    // Optional v0.8.0 Pinned Checkpoint Status Card
    let pinnedCardMd = "";
    let pinnedStatusCount = 0;
    if (pinnedStatus && selected.length > 0) {
      const card = buildPinnedStatusCard(selected, { lang: isEn ? "en" : "id" });
      if (earlyTurns.length > 0 || card.statusCount > 0 || card.versionCount > 0) {
        pinnedCardMd = card.markdown;
        pinnedStatusCount = card.statusCount;
      }
      if (redactEnabled && pinnedCardMd) {
        const rd = redactSensitiveText(pinnedCardMd, { enabled: true, customTerms });
        pinnedCardMd = rd.text;
        redactedCount += rd.count;
      }
    }

    // Process early digest zone
    const digestLines = earlyTurns
      .map((m, i) => {
        let summary = extractTurnDigest(m.text, digestMaxChars);
        if (redactEnabled && summary) {
          const rd = redactSensitiveText(summary, { enabled: true, customTerms });
          summary = rd.text;
          redactedCount += rd.count;
        }
        if (!summary) return "";
        const roleTag = m.role === "user" ? "User" : "Assistant";
        return `- **#${i + 1} ${roleTag}:** ${summary}`;
      })
      .filter(Boolean);

    // Process recent full-depth zone
    let parsedRecent = recentTurns.map((m) => ({ ...m, segments: splitSegments(m.text) }));
    let supersededCode = 0;
    if (applyFilters && options?.dedupeSupersededCode) {
      const dd = applySupersededCodeDedupe(parsedRecent, { lang: isEn ? "en" : "id" });
      parsedRecent = dd.parsedMessages;
      supersededCode = dd.superseded;
    }
    const codeMsgIndices = [];
    const assistantIndices = [];
    parsedRecent.forEach((m, idx) => {
      if (m.segments.some((s) => s.type === "code")) codeMsgIndices.push(idx);
      if (m.role === "assistant") assistantIndices.push(idx);
    });

    const keepCodeSet =
      codeMode === "recent"
        ? new Set(keepRecentCode > 0 ? codeMsgIndices.slice(-keepRecentCode) : [])
        : null;

    const protectedAssistantSet = new Set(
      protectLastAssistant > 0 ? assistantIndices.slice(-protectLastAssistant) : []
    );

    const processedRecent = parsedRecent.map((m, idx) => {
      const isProtected = protectedAssistantSet.has(idx);
      const cf = applyCodeFilter(m.segments, codeMode, {
        keepCodeInThisMsg: keepCodeSet ? keepCodeSet.has(idx) : false,
        maxCodeLines,
      });
      removedCode += cf.removed;
      truncatedCode += cf.truncated;

      let finalText = cf.text;
      if (
        trimEnabled &&
        !isProtected &&
        (!trimAssistantOnly || m.role === "assistant")
      ) {
        const tf = applyLongOutputFilter(finalText, trimMode, trimMaxChars);
        finalText = tf.text;
        if (tf.trimmed) trimmedMsgs++;
      }

      if (redactEnabled) {
        const rd = redactSensitiveText(finalText, { enabled: true, customTerms });
        finalText = rd.text;
        redactedCount += rd.count;
      }

      return { role: m.role, text: finalText };
    });

    const filterNotes = [];
    if (genUiRemovedChars > 0) {
      filterNotes.push(
        isEn
          ? `GenUI/JSX stripped (${formatNumber(genUiRemovedChars)} chars)`
          : `GenUI/JSX dibersihkan (${formatNumber(genUiRemovedChars)} kar)`
      );
    }
    if (mergeAssistant && rawNodeCount > mergedTurnCount) {
      filterNotes.push(
        isEn
          ? `${rawNodeCount} nodes → ${mergedTurnCount} turns`
          : `${rawNodeCount} node → ${mergedTurnCount} turn`
      );
    }
    if (merged.skippedNarration > 0) {
      filterNotes.push(
        isEn
          ? `${merged.skippedNarration} narration skipped`
          : `${merged.skippedNarration} narasi dilewati`
      );
    }
    if (roleMode === "assistant_only") {
      filterNotes.push(isEn ? "Assistant-only" : "Khusus Assistant");
    }
    if (pinnedCardMd) {
      filterNotes.push(isEn ? "Pinned status card" : "Status card disematkan");
    }
    if (earlyTurns.length > 0) {
      if (trimmedMsgs > 0) {
        filterNotes.push(
          isEn
            ? `${earlyTurns.length} earlier digested + ${recentTurns.length} recent (${trimmedMsgs} trimmed)`
            : `${earlyTurns.length} awal diringkas + ${recentTurns.length} terbaru (${trimmedMsgs} dipotong)`
        );
      } else {
        filterNotes.push(
          isEn
            ? `${earlyTurns.length} earlier digested + ${recentTurns.length} full recent`
            : `${earlyTurns.length} awal diringkas + ${recentTurns.length} terbaru utuh`
        );
      }
    }
    if (supersededCode) {
      filterNotes.push(
        isEn ? `${supersededCode} superseded code deduped` : `${supersededCode} kode lama diringkas`
      );
    }
    if (removedCode) {
      filterNotes.push(
        isEn ? `${removedCode} code blocks removed` : `${removedCode} blok kode dihapus`
      );
    }
    if (truncatedCode) {
      filterNotes.push(
        isEn ? `${truncatedCode} code blocks truncated` : `${truncatedCode} blok kode dipangkas`
      );
    }
    if (trimmedMsgs) {
      filterNotes.push(
        isEn ? `${trimmedMsgs} long messages trimmed` : `${trimmedMsgs} pesan panjang dipotong`
      );
    }
    if (redactedCount) {
      filterNotes.push(
        isEn ? `${redactedCount} secrets/emails redacted` : `${redactedCount} secret/email disensor`
      );
    }

    const handoff = options?.handoff
      ? buildHandoffPreamble(options?.handoffTemplate, {
          isEn,
          trimmedMsgs,
          hasFilters: filterNotes.length > 0,
        })
      : "";

    const header = [
      `# ${title}`,
      "",
      isEn ? `- **Started:** ${dateStr}` : `- **Tanggal mulai:** ${dateStr}`,
      isEn
        ? `- **Turns exported:** ${selected.length}${isTruncatedCount ? ` (of ${roleFiltered.length} merged, ${rawNodeCount} raw nodes)` : rawNodeCount !== selected.length ? ` (from ${rawNodeCount} raw nodes)` : ""}`
        : `- **Turn diekspor:** ${selected.length}${isTruncatedCount ? ` (dari ${roleFiltered.length} turn, ${rawNodeCount} node mentah)` : rawNodeCount !== selected.length ? ` (dari ${rawNodeCount} node mentah)` : ""}`,
      ...(filterNotes.length
        ? [isEn ? `- **Active filters:** ${filterNotes.join(", ")}` : `- **Filter aktif:** ${filterNotes.join(", ")}`]
        : []),
      "",
      "---",
      "",
    ].join("\n");

    const bodyParts = [];
    if (pinnedCardMd) {
      bodyParts.push(pinnedCardMd);
    }
    if (digestLines.length > 0) {
      bodyParts.push(
        isEn
          ? `## Earlier Context Digest (${digestLines.length} turns)\n\n${digestLines.join("\n")}`
          : `## Ringkasan Konteks Awal (${digestLines.length} turn)\n\n${digestLines.join("\n")}`
      );
    }

    const recentMarkdown = processedRecent
      .map((m) => `### ${m.role === "user" ? "User" : "Assistant"}\n\n${m.text}`)
      .join("\n\n---\n\n");

    if (digestLines.length > 0 && processedRecent.length > 0) {
      const recentHeading =
        trimmedMsgs > 0
          ? isEn
            ? `## Recent Context (${processedRecent.length} turns — ${trimmedMsgs} trimmed)`
            : `## Konteks Terbaru (${processedRecent.length} turn — ${trimmedMsgs} dipotong)`
          : isEn
            ? `## Recent Context (${processedRecent.length} turns — full depth)`
            : `## Konteks Terbaru (${processedRecent.length} turn — detail penuh)`;
      bodyParts.push(`${recentHeading}\n\n${recentMarkdown}`);
    } else if (recentMarkdown) {
      bodyParts.push(recentMarkdown);
    }

    const md = handoff + header + bodyParts.join("\n\n---\n\n");
    return {
      md,
      count: selected.length,
      total: rawNodeCount,
      rawNodeCount,
      mergedTurnCount,
      earlyDigestCount: earlyTurns.length,
      recentFullCount: recentTurns.length,
      pinnedStatusActive: Boolean(pinnedCardMd),
      pinnedStatusCount,
      statusCardMd: pinnedCardMd,
      genUiRemovedChars,
      skippedNarration: merged.skippedNarration,
      supersededCode,
      removedCode,
      truncatedCode,
      trimmedMsgs,
      redactedCount,
      estTokens: estimateTokens(md),
    };
  }

  // ── src/core/chunker.js ──
  function splitIntoFenceSafeBlocks(text) {
    const lines = String(text || "").split("\n");
    const blocks = [];
    let current = [];
    let inFence = false;
    let fenceChar = "";
    let fenceLen = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);

      if (fenceMatch) {
        const marker = fenceMatch[1];
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim() === marker) {
          inFence = false;
        }
      }

      // Prefer splitting cleanly on blank lines or horizontal section rules when outside a fence
      if (!inFence && line === "" && current.length > 0) {
        current.push(line);
        blocks.push(current.join("\n"));
        current = [];
        continue;
      }

      current.push(line);
    }

    if (current.length > 0) {
      blocks.push(current.join("\n"));
    }

    return blocks;
  }

  function buildPartBanner(index, total, { title, lang, chars, tokens }) {
    const isEn = lang === "en";
    const isLast = index === total;
    const safeTitle = title || "Untitled";
    const charStr = formatNumber(chars);
    const tokStr = formatNumber(tokens);

    if (isEn) {
      const tail = isLast
        ? `Final part — all ${total} parts uploaded. Briefly confirm context received, then proceed.`
        : `Wait until all ${total} parts are uploaded before answering.`;
      return `> **[Part ${index}/${total}]** — *${safeTitle}* — ~${charStr} chars (~${tokStr} tokens). ${tail}\n\n`;
    }

    const tail = isLast
      ? `Bagian terakhir — seluruh ${total} bagian telah diterima. Konfirmasi singkat bahwa konteks dipahami, lalu lanjutkan.`
      : `Tunggu sampai seluruh ${total} bagian diunggah sebelum menjawab.`;
    return `> **[Bagian ${index}/${total}]** — *${safeTitle}* — ~${charStr} kar (~${tokStr} token). ${tail}\n\n`;
  }
  function splitMarkdownIntoParts(markdown, options = {}) {
    const text = String(markdown || "");
    const maxChars = Math.max(2000, parseInt(options.maxChars, 10) || 60000);
    const title = options.title || "Untitled";
    const lang = options.lang === "en" ? "en" : "id";
    const pinStatus = Boolean(options.pinStatus);
    const statusCard = String(options.statusCard || "").trim();
    const baseName = options.baseName || "handoff";

    if (!text || text.length <= maxChars) {
      return {
        isSplit: false,
        totalParts: 1,
        totalChars: text.length,
        parts: [
          {
            index: 1,
            total: 1,
            content: text,
            chars: text.length,
            tokens: estimateTokens(text),
            filename: `${baseName}.md`,
          },
        ],
      };
    }

    // Reserve room for banner + optional repeated status card on Part 2..N
    const statusPrefix =
      pinStatus && statusCard ? `${statusCard}\n\n---\n\n` : "";
    const overhead = Math.min(Math.floor(maxChars * 0.25), 320 + statusPrefix.length);
    const bodyBudget = Math.max(1000, maxChars - overhead);

    const blocks = splitIntoFenceSafeBlocks(text);
    const rawChunks = [];
    let buf = "";

    for (const block of blocks) {
      if (buf && buf.length + block.length + 1 > bodyBudget) {
        rawChunks.push(buf.trimEnd());
        buf = "";
      }

      if (block.length > bodyBudget && !buf) {
        // Single huge block (e.g., giant code block or unbroken prose): keep intact if fence-safe
        rawChunks.push(block.trimEnd());
        continue;
      }

      buf = buf ? `${buf}\n${block}` : block;
    }

    if (buf.trim()) {
      rawChunks.push(buf.trimEnd());
    }

    const total = rawChunks.length;
    if (total <= 1) {
      return {
        isSplit: false,
        totalParts: 1,
        totalChars: text.length,
        parts: [
          {
            index: 1,
            total: 1,
            content: text,
            chars: text.length,
            tokens: estimateTokens(text),
            filename: `${baseName}.md`,
          },
        ],
      };
    }

    const padWidth = String(total).length;
    const parts = rawChunks.map((chunkBody, idx) => {
      const partNum = idx + 1;
      // Pin Status Card on Part 2..N only if not already present inside this chunk
      const needsCard =
        partNum > 1 &&
        statusPrefix &&
        !chunkBody.includes("## Pinned Checkpoint Status") &&
        !chunkBody.includes("## Status Checkpoint Utama");
      const contentCore = needsCard ? `${statusPrefix}${chunkBody}` : chunkBody;
      const estChars = contentCore.length + 220;
      const banner = buildPartBanner(partNum, total, {
        title,
        lang,
        chars: estChars,
        tokens: estimateTokens(contentCore),
      });
      const fullContent = `${banner}${contentCore}`;
      const padded = String(partNum).padStart(padWidth, "0");
      return {
        index: partNum,
        total,
        content: fullContent,
        chars: fullContent.length,
        tokens: estimateTokens(fullContent),
        filename: `${baseName}_part-${padded}-of-${total}.md`,
      };
    });

    return {
      isSplit: true,
      totalParts: total,
      totalChars: text.length,
      parts,
    };
  }

  // ── src/core/budget.js ──
  const TOKEN_BUDGETS = [0, 4000, 8000, 16000, 32000, 64000, 100000];
  function fitOptionsToTokenBudget(
    meta,
    allMessages,
    baseOptions,
    targetTokens,
    buildMarkdownFn
  ) {
    const budget = parseInt(targetTokens, 10) || 0;
    if (budget <= 0) {
      const res = buildMarkdownFn(meta, allMessages, baseOptions, true);
      return {
        fittedOptions: baseOptions,
        result: res,
        adjusted: false,
        budgetMet: true,
        stepsApplied: [],
      };
    }

    let current = { ...baseOptions };
    let res = buildMarkdownFn(meta, allMessages, current, true);
    if (res.estTokens <= budget) {
      return {
        fittedOptions: current,
        result: res,
        adjusted: false,
        budgetMet: true,
        stepsApplied: [],
      };
    }

    const stepsApplied = [];

    // Step 1: Turn on Two-Zone compression & step down recentFullTurns progressively
    const turnLadder = [36, 24, 18, 12, 8, 6, 4, 2, 1];
    current.stripGenUi = true;
    current.collapseSandbox = true;
    current.mergeAssistant = true;
    current.skipNarration = true;
    current.pinnedStatus = true;
    current.digestEarlier = true;

    for (const n of turnLadder) {
      const curN = parseInt(current.recentFullTurns, 10) || 999;
      if (n >= curN && res.estTokens <= budget) break;
      current.recentFullTurns = String(n);
      current.protectLastAssistant = String(Math.min(parseInt(current.protectLastAssistant, 10) || n, n));
      res = buildMarkdownFn(meta, allMessages, current, true);
      if (res.estTokens <= budget) {
        stepsApplied.push(`recentTurns→${n}`);
        return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
      }
    }
    stepsApplied.push("recentTurns→1");

    // Step 2: Deduplicate superseded code & limit code blocks to recent / strip
    current.dedupeSupersededCode = true;
    res = buildMarkdownFn(meta, allMessages, current, true);
    if (res.estTokens <= budget) {
      stepsApplied.push("dedupeCode");
      return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
    }

    for (const keepN of [2, 1, 0]) {
      current.codeMode = keepN === 0 ? "strip" : "recent";
      current.codeRecent = String(keepN);
      res = buildMarkdownFn(meta, allMessages, current, true);
      if (res.estTokens <= budget) {
        stepsApplied.push(keepN === 0 ? "code→strip" : `codeRecent→${keepN}`);
        return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
      }
    }
    stepsApplied.push("code→strip");

    // Step 3: Enable progressive long-output trimming
    current.trimEnabled = true;
    current.trimAssistantOnly = true;
    for (const maxChars of [2000, 1200, 800]) {
      current.trimChars = String(maxChars);
      res = buildMarkdownFn(meta, allMessages, current, true);
      if (res.estTokens <= budget) {
        stepsApplied.push(`trim→${maxChars}`);
        return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
      }
    }
    stepsApplied.push("trim→800");

    // Step 4: Tighten early digest length
    for (const dChars of [180, 120, 80]) {
      current.digestMaxChars = String(dChars);
      res = buildMarkdownFn(meta, allMessages, current, true);
      if (res.estTokens <= budget) {
        stepsApplied.push(`digest→${dChars}`);
        return { fittedOptions: current, result: res, adjusted: true, budgetMet: true, stepsApplied };
      }
    }
    stepsApplied.push("digest→80");

    return {
      fittedOptions: current,
      result: res,
      adjusted: true,
      budgetMet: res.estTokens <= budget,
      stepsApplied,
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

  /* Expandable Advanced Settings Panel */
  .advanced-panel {
    border: 1px solid #334155;
    border-radius: 10px;
    background: rgba(15, 23, 42, 0.55);
    margin-bottom: 12px;
    overflow: hidden;
  }

  .advanced-summary {
    list-style: none;
    cursor: pointer;
    padding: 10px 12px;
    font-size: 12px;
    font-weight: 700;
    color: #cbd5e1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    user-select: none;
    transition: background 0.15s, color 0.15s;
  }

  .advanced-summary::-webkit-details-marker {
    display: none;
  }

  .advanced-summary::after {
    content: "▸";
    color: #64748b;
    font-size: 12px;
    transition: transform 0.15s ease;
  }

  .advanced-panel[open] > .advanced-summary {
    border-bottom: 1px solid #334155;
    color: #f8fafc;
  }

  .advanced-panel[open] > .advanced-summary::after {
    transform: rotate(90deg);
    color: #60a5fa;
  }

  .advanced-summary:hover {
    background: rgba(30, 41, 59, 0.7);
    color: #f8fafc;
  }

  .advanced-body {
    padding: 10px 12px 2px;
  }

  .preset-btn {
    min-width: 96px;
  }

  .part-tabs {
    display: none;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 6px;
  }

  .part-tabs.visible {
    display: flex;
  }

  .part-tab-btn {
    padding: 4px 9px;
    border-radius: 6px;
    border: 1px solid #334155;
    background: #0f172a;
    color: #cbd5e1;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }

  .part-tab-btn:hover {
    border-color: #60a5fa;
    color: #f8fafc;
  }

  .part-tab-btn.active {
    background: #1d4ed8;
    border-color: #3b82f6;
    color: #ffffff;
  }

  .adv-footer-row {
    display: flex;
    justify-content: flex-end;
    margin-top: 6px;
  }

  .btn-xs {
    padding: 4px 9px;
    font-size: 11px;
    border-radius: 6px;
  }

  .split-options {
    display: none;
    margin-top: 8px;
  }

  .split-options.visible {
    display: block;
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
              <span class="badge">v1.0.2 · Shadow DOM</span>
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

              <!-- SIMPLE MODE (DEFAULT) -->
              <div class="presets" id="cge-presets">
                ${presetButtonsHtml}
              </div>
              <div class="sub-row visible" id="cge-budget-wrap" style="margin-bottom:8px">
                <span data-i18n="labelTokenBudget"></span>
                <select id="cge-token-budget" style="width:auto;min-width:170px">
                  <option value="0" data-i18n="budgetOff"></option>
                  <option value="4000">≤ 4K tok</option>
                  <option value="8000">≤ 8K tok</option>
                  <option value="16000">≤ 16K tok</option>
                  <option value="32000">≤ 32K tok</option>
                  <option value="64000">≤ 64K tok</option>
                  <option value="100000">≤ 100K tok</option>
                </select>
              </div>

              <div class="general-opts">
                <label class="check-label">
                  <input type="checkbox" id="cge-handoff" checked />
                  <span data-i18n="labelHandoff"></span>
                </label>
                <div class="sub-row visible" id="cge-handoff-template-wrap">
                  <span data-i18n="labelHandoffTemplate"></span>
                  <select id="cge-handoff-template" style="width:auto;min-width:190px">
                    <option value="general" data-i18n="tplGeneral"></option>
                    <option value="continue_coding" data-i18n="tplContinueCoding"></option>
                    <option value="debug_audit" data-i18n="tplDebugAudit"></option>
                    <option value="write_docs" data-i18n="tplWriteDocs"></option>
                    <option value="exec_summary" data-i18n="tplExecSummary"></option>
                  </select>
                </div>
                <label class="check-label">
                  <input type="checkbox" id="cge-redact" />
                  <span data-i18n="labelRedact"></span>
                </label>
              </div>

              <!-- ADVANCED MODE (EXPANDABLE) -->
              <details class="advanced-panel" id="cge-advanced-panel">
                <summary class="advanced-summary" data-i18n="advancedSummary"></summary>
                <div class="advanced-body">
                  <div class="card-section">
                    <div class="section-label" data-i18n="sectionTwoZone"></div>
                    <div class="general-opts" style="margin-bottom:0">
                      <label class="check-label">
                        <input type="checkbox" id="cge-pinned-status" checked />
                        <span data-i18n="labelPinnedStatus"></span>
                      </label>
                      <label class="check-label">
                        <input type="checkbox" id="cge-digest-earlier" checked />
                        <span data-i18n="labelDigestEarlier"></span>
                      </label>
                      <div class="sub-row visible" id="cge-twozone-wrap">
                        <span data-i18n="labelRecentFullTurns"></span>
                        <input type="number" id="cge-recent-full" min="1" value="8" />
                      </div>
                      <div class="sub-row visible" id="cge-digest-chars-wrap">
                        <span data-i18n="labelDigestMaxChars"></span>
                        <input type="number" id="cge-digest-chars" min="60" max="600" step="20" value="220" />
                      </div>
                    </div>
                  </div>

                  <div class="card-section">
                    <div class="section-label" data-i18n="sectionOptimize"></div>
                    <div class="general-opts" style="margin-bottom:0">
                      <label class="row">
                        <span data-i18n="labelRoleMode"></span>
                        <select id="cge-role-mode" style="width:auto;min-width:215px">
                          <option value="both" data-i18n="roleBoth"></option>
                          <option value="assistant_only" data-i18n="roleAssistantOnly"></option>
                        </select>
                      </label>
                      <label class="check-label">
                        <input type="checkbox" id="cge-strip-genui" checked />
                        <span data-i18n="labelStripGenUi"></span>
                      </label>
                      <label class="check-label">
                        <input type="checkbox" id="cge-collapse-sandbox" />
                        <span data-i18n="labelCollapseSandbox"></span>
                      </label>
                      <label class="check-label">
                        <input type="checkbox" id="cge-merge-assistant" checked />
                        <span data-i18n="labelMergeAssistant"></span>
                      </label>
                      <label class="check-label">
                        <input type="checkbox" id="cge-skip-narration" checked />
                        <span data-i18n="labelSkipNarration"></span>
                      </label>
                      <label class="row">
                        <span data-i18n="labelProtectLast"></span>
                        <input type="number" id="cge-protect-last" min="0" value="2" />
                      </label>
                      <label class="row">
                        <span data-i18n="labelLastN"></span>
                        <input type="number" id="cge-last" min="1" placeholder="Semua" />
                      </label>
                    </div>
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
                    <label class="check-label" style="margin-top:8px">
                      <input type="checkbox" id="cge-dedupe-code" />
                      <span data-i18n="labelDedupeCode"></span>
                    </label>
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
                        <input type="number" id="cge-trim-chars" min="100" step="100" value="2500" />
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

                  <div class="card-section">
                    <label class="check-label section-title">
                      <input type="checkbox" id="cge-split-enabled" />
                      <span data-i18n="sectionSplit"></span>
                    </label>
                    <div class="split-options" id="cge-split-options">
                      <label class="row">
                        <span data-i18n="labelSplitMaxChars"></span>
                        <input type="number" id="cge-split-max-chars" min="5000" step="5000" value="60000" />
                      </label>
                      <label class="check-label">
                        <input type="checkbox" id="cge-split-pin-status" checked />
                        <span data-i18n="labelSplitPinStatus"></span>
                      </label>
                    </div>
                  </div>

                  <div class="card-section">
                    <div class="section-label" data-i18n="labelCustomRedact"></div>
                    <textarea class="manual-ta" id="cge-custom-redact" style="height:48px;margin-top:0"></textarea>
                  </div>
                  <div class="adv-footer-row">
                    <button type="button" class="btn btn-ghost btn-xs" id="cge-reset-settings" data-i18n="btnResetSettings"></button>
                  </div>
                </div>
              </details>

              <div class="actions">
                <button type="button" class="btn btn-copy" id="cge-copy" data-i18n="btnCopy"></button>
                <button type="button" class="btn btn-md" id="cge-dl-md" data-i18n="btnDownloadMd"></button>
                <button type="button" class="btn btn-secondary" id="cge-preview-btn" data-i18n="btnPreview"></button>
                <button type="button" class="btn btn-ghost" id="cge-dl-json" title="Download raw JSON">.json</button>
              </div>

              <div class="preview-wrap" id="cge-preview-wrap">
                <div class="part-tabs" id="cge-part-tabs"></div>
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
      tokenBudget: $("#cge-token-budget"),
      handoff: $("#cge-handoff"),
      handoffTemplateWrap: $("#cge-handoff-template-wrap"),
      handoffTemplate: $("#cge-handoff-template"),
      redact: $("#cge-redact"),
      customRedact: $("#cge-custom-redact"),
      splitEnabled: $("#cge-split-enabled"),
      splitOptions: $("#cge-split-options"),
      splitMaxChars: $("#cge-split-max-chars"),
      splitPinStatus: $("#cge-split-pin-status"),
      resetSettingsBtn: $("#cge-reset-settings"),
      partTabs: $("#cge-part-tabs"),
      pinnedStatus: $("#cge-pinned-status"),
      digestEarlier: $("#cge-digest-earlier"),
      twoZoneWrap: $("#cge-twozone-wrap"),
      digestCharsWrap: $("#cge-digest-chars-wrap"),
      recentFull: $("#cge-recent-full"),
      digestChars: $("#cge-digest-chars"),
      roleMode: $("#cge-role-mode"),
      stripGenUi: $("#cge-strip-genui"),
      collapseSandbox: $("#cge-collapse-sandbox"),
      mergeAssistant: $("#cge-merge-assistant"),
      skipNarration: $("#cge-skip-narration"),
      protectLast: $("#cge-protect-last"),
      lastN: $("#cge-last"),
      codeMode: $("#cge-code-mode"),
      dedupeCode: $("#cge-dedupe-code"),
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
      els.customRedact.placeholder = dict.customRedactPlaceholder;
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
        handoffTemplate: els.handoffTemplate.value,
        splitEnabled: els.splitEnabled.checked,
        splitMaxChars: els.splitMaxChars.value,
        splitPinStatus: els.splitPinStatus.checked,
        redactEnabled: els.redact.checked,
        customRedactTerms: els.customRedact.value,
        pinnedStatus: els.pinnedStatus.checked,
        digestEarlier: els.digestEarlier.checked,
        recentFullTurns: els.recentFull.value,
        digestMaxChars: els.digestChars.value,
        roleMode: els.roleMode.value,
        stripGenUi: els.stripGenUi.checked,
        collapseSandbox: els.collapseSandbox.checked,
        mergeAssistant: els.mergeAssistant.checked,
        skipNarration: els.skipNarration.checked,
        protectLastAssistant: els.protectLast.value,
        lastN: els.lastN.value,
        tokenBudget: els.tokenBudget.value,
        dedupeSupersededCode: els.dedupeCode.checked,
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
      els.roleMode.value = preset.roleMode;
      els.stripGenUi.checked = preset.stripGenUi;
      els.collapseSandbox.checked = preset.collapseSandbox;
      els.mergeAssistant.checked = preset.mergeAssistant;
      els.skipNarration.checked = preset.skipNarration;
      els.pinnedStatus.checked = Boolean(preset.pinnedStatus);
      els.digestEarlier.checked = preset.digestEarlier;
      els.recentFull.value = String(preset.recentFullTurns || 8);
      els.digestChars.value = String(preset.digestMaxChars || 220);
      els.protectLast.value = String(preset.protectLastAssistant ?? 2);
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

    function applySettings(saved) {
      if (!saved || typeof saved !== "object") return false;
      if (saved.activePreset && PRESETS[saved.activePreset]) {
        applyPreset(saved.activePreset);
      }
      if (typeof saved.handoff === "boolean") els.handoff.checked = saved.handoff;
      if (typeof saved.handoffTemplate === "string") els.handoffTemplate.value = saved.handoffTemplate;
      if (typeof saved.redactEnabled === "boolean") els.redact.checked = saved.redactEnabled;
      if (typeof saved.customRedactTerms === "string") els.customRedact.value = saved.customRedactTerms;
      if (typeof saved.pinnedStatus === "boolean") els.pinnedStatus.checked = saved.pinnedStatus;
      if (typeof saved.digestEarlier === "boolean") els.digestEarlier.checked = saved.digestEarlier;
      if (saved.recentFullTurns !== undefined && saved.recentFullTurns !== "") els.recentFull.value = String(saved.recentFullTurns);
      if (saved.digestMaxChars !== undefined && saved.digestMaxChars !== "") els.digestChars.value = String(saved.digestMaxChars);
      if (typeof saved.roleMode === "string") els.roleMode.value = saved.roleMode;
      if (typeof saved.stripGenUi === "boolean") els.stripGenUi.checked = saved.stripGenUi;
      if (typeof saved.collapseSandbox === "boolean") els.collapseSandbox.checked = saved.collapseSandbox;
      if (typeof saved.mergeAssistant === "boolean") els.mergeAssistant.checked = saved.mergeAssistant;
      if (typeof saved.skipNarration === "boolean") els.skipNarration.checked = saved.skipNarration;
      if (saved.protectLastAssistant !== undefined && saved.protectLastAssistant !== "") els.protectLast.value = String(saved.protectLastAssistant);
      if (typeof saved.lastN === "string") els.lastN.value = saved.lastN;
      if (saved.tokenBudget !== undefined && saved.tokenBudget !== "") els.tokenBudget.value = String(saved.tokenBudget);
      if (typeof saved.dedupeSupersededCode === "boolean") els.dedupeCode.checked = saved.dedupeSupersededCode;
      if (typeof saved.codeMode === "string") els.codeMode.value = saved.codeMode;
      if (saved.codeRecent !== undefined && saved.codeRecent !== "") els.codeRecent.value = String(saved.codeRecent);
      if (saved.codeLines !== undefined && saved.codeLines !== "") els.codeLines.value = String(saved.codeLines);
      if (typeof saved.trimEnabled === "boolean") els.trimEnabled.checked = saved.trimEnabled;
      if (saved.trimChars !== undefined && saved.trimChars !== "") els.trimChars.value = String(saved.trimChars);
      if (typeof saved.trimMode === "string") els.trimMode.value = saved.trimMode;
      if (typeof saved.trimAssistantOnly === "boolean") els.trimAssistantOnly.checked = saved.trimAssistantOnly;
      if (typeof saved.splitEnabled === "boolean") els.splitEnabled.checked = saved.splitEnabled;
      if (saved.splitMaxChars !== undefined && saved.splitMaxChars !== "") els.splitMaxChars.value = String(saved.splitMaxChars);
      if (typeof saved.splitPinStatus === "boolean") els.splitPinStatus.checked = saved.splitPinStatus;
      setActivePreset(saved.activePreset && PRESETS[saved.activePreset] ? saved.activePreset : null);
      return true;
    }

    function syncConditionalUI() {
      const cm = els.codeMode.value;
      els.codeRecentWrap.classList.toggle("visible", cm === "recent");
      els.codeLinesWrap.classList.toggle("visible", cm === "truncate");
      els.trimOptions.classList.toggle("visible", els.trimEnabled.checked);
      els.twoZoneWrap.classList.toggle("visible", els.digestEarlier.checked);
      els.digestCharsWrap.classList.toggle("visible", els.digestEarlier.checked);
      els.batchSizeWrap.classList.toggle("visible", els.bulkTarget.value === "zip");
      els.handoffTemplateWrap.classList.toggle("visible", els.handoff.checked);
      els.splitOptions.classList.toggle("visible", els.splitEnabled.checked);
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
      applySettings,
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

    // Muat pengaturan tersimpan (localStorage) atau fallback ke preset Balanced
    let activePresetId = "balanced";
    const savedSettings = loadSettings();
    if (savedSettings) {
      modal.applyPreset("balanced");
      modal.applySettings(savedSettings);
      activePresetId = savedSettings.activePreset ?? null;
    } else {
      modal.applyPreset("balanced");
    }
    modal.syncConditionalUI();
    modal.setBulkStatus(t().bulkIdle);

    function persistCurrentSettings(presetOverride) {
      if (presetOverride !== undefined) activePresetId = presetOverride;
      saveSettings({ ...modal.readOptions(), activePreset: activePresetId });
    }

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

    let activePartIndex = 0;
    let lastSplitResult = null;

    function computeSingleExport(opts) {
      const budgetNum = parseInt(opts.tokenBudget, 10) || 0;
      const budgetFit = budgetNum > 0
        ? fitOptionsToTokenBudget(meta, allMessages, opts, budgetNum, buildMarkdown)
        : { result: buildMarkdown(meta, allMessages, opts, true), adjusted: false, budgetMet: true };
      const filtered = budgetFit.result;
      const split = opts.splitEnabled
        ? splitMarkdownIntoParts(filtered.md, {
            maxChars: opts.splitMaxChars,
            title,
            lang: modal.getLang(),
            pinStatus: opts.splitPinStatus,
            statusCard: filtered.statusCardMd,
            baseName: fname,
          })
        : {
            isSplit: false,
            totalParts: 1,
            totalChars: filtered.md.length,
            parts: [
              {
                index: 1,
                total: 1,
                content: filtered.md,
                chars: filtered.md.length,
                tokens: filtered.estTokens,
                filename: `${fname}.md`,
              },
            ],
          };
      lastSplitResult = split;
      if (activePartIndex >= split.parts.length) activePartIndex = 0;
      return { filtered, split, budgetNum, budgetFit };
    }

    function renderPartTabs(split) {
      if (!split || !split.isSplit) {
        els.partTabs.classList.remove("visible");
        els.partTabs.innerHTML = "";
        return;
      }
      const isEn = modal.getLang() === "en";
      els.partTabs.innerHTML = "";
      split.parts.forEach((part, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "part-tab-btn" + (idx === activePartIndex ? " active" : "");
        btn.textContent = isEn ? `Part ${part.index}/${part.total}` : `Bagian ${part.index}/${part.total}`;
        btn.title = `${formatNumber(part.chars)} chars · ~${formatNumber(part.tokens)} tok`;
        btn.addEventListener("click", () => {
          activePartIndex = idx;
          renderPartTabs(split);
          els.preview.value = part.content;
        });
        els.partTabs.appendChild(btn);
      });
      els.partTabs.classList.add("visible");
    }

    function refreshStats() {
      modal.syncConditionalUI();
      const opts = modal.readOptions();
      const raw = buildMarkdown(meta, allMessages, opts, false);
      const { filtered, split, budgetNum, budgetFit } = computeSingleExport(opts);

      let line1 = t().statLine(
        filtered.count,
        filtered.total,
        formatNumber(filtered.md.length),
        formatNumber(filtered.estTokens)
      );

      if (filtered.md.length < raw.md.length && raw.md.length > 0) {
        const pctSaved = Math.round(((raw.md.length - filtered.md.length) / raw.md.length) * 100);
        line1 += t().statSaved(pctSaved, formatNumber(raw.estTokens));
      } else if (filtered.md.length > raw.md.length && (opts.handoff || filtered.pinnedStatusActive)) {
        const diffChars = filtered.md.length - raw.md.length;
        line1 += t().statOverhead(formatNumber(diffChars));
      }
      if (split.isSplit) {
        line1 += t().statSplitParts(split.totalParts);
      }

      const isEn = modal.getLang() === "en";
      const tags = [];
      if (filtered.genUiRemovedChars) tags.push(isEn ? `GenUI -${formatNumber(filtered.genUiRemovedChars)} chars` : `GenUI -${formatNumber(filtered.genUiRemovedChars)} kar`);
      if (filtered.skippedNarration) tags.push(isEn ? `${filtered.skippedNarration} narration skipped` : `${filtered.skippedNarration} narasi dilewati`);
      if (filtered.pinnedStatusActive) tags.push("status card");
      if (filtered.earlyDigestCount) tags.push(isEn ? `${filtered.earlyDigestCount} digest + ${filtered.recentFullCount} full` : `${filtered.earlyDigestCount} ringkas + ${filtered.recentFullCount} utuh`);
      else if (budgetFit.fittedOptions ? budgetFit.fittedOptions.digestEarlier : opts.digestEarlier) {
        const effLimit = parseInt((budgetFit.fittedOptions || opts).recentFullTurns, 10) || 0;
        if (effLimit > 0 && filtered.count <= effLimit) {
          tags.push(t().statWithinTierLimit(filtered.count, effLimit));
        }
      }
      if (budgetNum > 0) tags.push(t().budgetTag(formatNumber(budgetNum), budgetFit.budgetMet));
      if (filtered.supersededCode) tags.push(isEn ? `${filtered.supersededCode} superseded` : `${filtered.supersededCode} kode lama diringkas`);
      if (filtered.removedCode) tags.push(isEn ? `${filtered.removedCode} code stripped` : `${filtered.removedCode} kode dihapus`);
      if (filtered.truncatedCode) tags.push(isEn ? `${filtered.truncatedCode} code truncated` : `${filtered.truncatedCode} kode dipangkas`);
      if (filtered.trimmedMsgs) tags.push(isEn ? `${filtered.trimmedMsgs} msgs trimmed` : `${filtered.trimmedMsgs} pesan dipotong`);
      if (filtered.redactedCount) tags.push(isEn ? `${filtered.redactedCount} redacted` : `${filtered.redactedCount} disensor`);

      els.stats.textContent = tags.length ? `${line1}
  Filter: ${tags.join(" · ")}` : line1;

      els.dlMdBtn.textContent = split.isSplit
        ? t().btnDownloadZipParts(split.totalParts)
        : t().btnDownloadMd;

      if (els.previewWrap.classList.contains("visible")) {
        renderPartTabs(split);
        els.preview.value = split.parts[activePartIndex]?.content || filtered.md;
      }
    }

    refreshStatsRef = refreshStats;
    modal.setStatus(title, "ready");
    els.controls.style.display = "block";
    refreshStats();

    els.presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        modal.applyPreset(btn.dataset.preset);
        persistCurrentSettings(btn.dataset.preset);
        refreshStats();
      });
    });

    [
      els.handoff,
      els.tokenBudget,
      els.handoffTemplate,
      els.redact,
      els.customRedact,
      els.pinnedStatus,
      els.digestEarlier,
      els.recentFull,
      els.digestChars,
      els.roleMode,
      els.stripGenUi,
      els.collapseSandbox,
      els.mergeAssistant,
      els.skipNarration,
      els.protectLast,
      els.lastN,
      els.dedupeCode,
      els.codeMode,
      els.codeRecent,
      els.codeLines,
      els.trimEnabled,
      els.trimChars,
      els.trimMode,
      els.trimAssistantOnly,
      els.splitEnabled,
      els.splitMaxChars,
      els.splitPinStatus,
    ].forEach((el) => {
      const isMetaOnly =
        el === els.tokenBudget ||
        el === els.handoffTemplate ||
        el === els.customRedact ||
        el === els.splitEnabled ||
        el === els.splitMaxChars ||
        el === els.splitPinStatus ||
        el === els.redact;
      const onManualChange = () => {
        if (!isMetaOnly) {
          modal.setActivePreset(null);
          persistCurrentSettings(null);
        } else {
          persistCurrentSettings(activePresetId);
        }
        refreshStats();
      };
      el.addEventListener("change", onManualChange);
      el.addEventListener("input", onManualChange);
    });

    els.resetSettingsBtn.addEventListener("click", () => {
      clearSettings();
      activePresetId = "balanced";
      modal.applyPreset("balanced");
      els.redact.checked = false;
      els.customRedact.value = "";
      els.tokenBudget.value = "0";
      els.dedupeCode.checked = false;
      els.handoffTemplate.value = "general";
      els.splitEnabled.checked = false;
      els.splitMaxChars.value = "60000";
      els.splitPinStatus.checked = true;
      activePartIndex = 0;
      refreshStats();
      const prev = els.resetSettingsBtn.textContent;
      els.resetSettingsBtn.textContent = t().settingsResetDone;
      setTimeout(() => {
        els.resetSettingsBtn.textContent = prev || t().btnResetSettings;
      }, 1500);
    });

    els.previewBtn.addEventListener("click", () => {
      const isHidden = !els.previewWrap.classList.contains("visible");
      els.previewWrap.classList.toggle("visible", isHidden);
      els.previewBtn.textContent = isHidden ? t().btnClosePreview : t().btnPreview;
      if (isHidden) {
        const { filtered, split } = computeSingleExport(modal.readOptions());
        renderPartTabs(split);
        els.preview.value = split.parts[activePartIndex]?.content || filtered.md;
      }
    });

    els.copyBtn.addEventListener("click", async () => {
      const { filtered, split } = computeSingleExport(modal.readOptions());
      const textToCopy =
        split.isSplit && els.previewWrap.classList.contains("visible")
          ? split.parts[activePartIndex]?.content || filtered.md
          : filtered.md;
      try {
        await navigator.clipboard.writeText(textToCopy);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = textToCopy;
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
      const { filtered, split } = computeSingleExport(modal.readOptions());
      if (split.isSplit) {
        const entries = split.parts.map((part) => ({
          path: part.filename,
          data: part.content,
        }));
        const zipBlob = buildZipBlob(entries);
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${fname}_${split.totalParts}-parts.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        downloadFile(filtered.md, `${fname}.md`, "text/markdown;charset=utf-8");
      }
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
    btn.title = "Open / Close ChatGPT Session Handoff (v1.0.2)";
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

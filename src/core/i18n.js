export const LANG_STORAGE_KEY = "cge_ui_lang";

export const MESSAGES = {
  id: {
    appTitle: "ChatGPT Session Handoff",
    tabSingle: "Chat Aktif (Handoff)",
    tabBulk: "Selective Bulk",
    statusCheckingUrl: "Memeriksa URL percakapan...",
    statusFetchingToken: "Mengambil session token...",
    statusDownloadingConvo: (shortId) => `Mengunduh percakapan ${shortId}...`,
    statusNotChatUrl: "URL bukan halaman percakapan (/c/<id>). Gunakan tab Selective Bulk untuk memilih banyak chat sekaligus.",
    labelHandoff: "Sertakan instruksi pengantar konteks sesi baru",
    labelRedact: "Sensor API Key, Token & Email (Redactor)",
    advancedSummary: "Pengaturan Lanjutan (Advanced)",
    sectionTwoZone: "Handoff Dua Zona (Inti Awal + Detail Terbaru)",
    labelDigestEarlier: "Ringkas konteks awal menjadi kesimpulan saja",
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
    labelRedact: "Redact API Keys, Tokens & Emails",
    advancedSummary: "Advanced Settings",
    sectionTwoZone: "Two-Zone Handoff (Digest Earlier + Full Recent)",
    labelDigestEarlier: "Digest earlier context into key conclusions only",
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
  },
};

export function normalizeLang(lang) {
  return lang === "en" ? "en" : "id";
}

export function getSavedLang() {
  try {
    if (typeof localStorage !== "undefined") {
      return normalizeLang(localStorage.getItem(LANG_STORAGE_KEY) || "id");
    }
  } catch {
    // ignore storage errors
  }
  return "id";
}

export function saveLang(lang) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LANG_STORAGE_KEY, normalizeLang(lang));
    }
  } catch {
    // ignore storage errors
  }
}

export function getDict(lang) {
  return MESSAGES[normalizeLang(lang)];
}

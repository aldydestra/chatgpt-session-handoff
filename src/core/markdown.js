import { splitSegments, applyCodeFilter } from "./code-filter.js";
import { applyLongOutputFilter } from "./output-trim.js";
import { redactSensitiveText } from "./redactor.js";
import { estimateTokens } from "./utils.js";

export function buildMarkdown(meta, allMessages, options, applyFilters = true) {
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

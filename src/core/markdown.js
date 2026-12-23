import { splitSegments, applyCodeFilter, applySupersededCodeDedupe } from "./code-filter.js";
import { applyLongOutputFilter } from "./output-trim.js";
import { redactSensitiveText } from "./redactor.js";
import {
  stripGenUiMarkup,
  mergeConsecutiveTurns,
  applyRoleFilter,
  extractTurnDigest,
  buildPinnedStatusCard,
} from "./context-optimizer.js";
import { estimateTokens, formatNumber } from "./utils.js";

export const HANDOFF_TEMPLATES = [
  "general",
  "continue_coding",
  "debug_audit",
  "write_docs",
  "exec_summary",
];

export function buildHandoffPreamble(templateId, { isEn = false, trimmedMsgs = 0, hasFilters = false } = {}) {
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

export function buildMarkdown(meta, allMessages, options = {}, applyFilters = true) {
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

import { splitSegments } from "./code-filter.js";

const GENUI_SELF_CLOSING_RE =
  /<(?:spacer|divider|icon|AsyncImage|Chart|Image|Avatar|Spinner|Skeleton|Progress|Divider|Spacer|Icon)\b[^>]*\/?>/gi;

const GENUI_PAIR_TAG_RE =
  /<\/?(?:row|col|column|box|card|grid|grid-item|stack|hstack|vstack|flex|panel|section|header|footer|text|title|subtitle|caption|label|badge|pill|chip|tag|button|checkbox|radio|switch|input|select|option|Link|Cite|Citation|Chart|AsyncImage|Tooltip|Popover|Modal|Dialog|Drawer|Tabs|Tab|Accordion|Collapse|Table|table|thead|tbody|tfoot|tr|td|th)\b[^>]*>/gi;

const GENUI_CTRL_LINE_RE =
  /^\s*\{(?:#(?:each|if|await|key)|:(?:else|then|catch)|\/(?:each|if|await|key)|@body|@html|@const|@debug)[^}]*\}\s*$/gm;

const GENUI_INLINE_CTRL_RE =
  /\{(?:#(?:each|if)|:(?:else)|\/(?:each|if)|@body)[^}]*\}/g;

const INLINE_SVG_RE = /<svg\b[^>]*>[\s\S]*?<\/svg>/gi;

const SANDBOX_LINK_RE = /\[([^\]]+)\]\(sandbox:\/[^)]+\)/g;

const NARRATION_START_RE =
  /^(?:saya akan|aku akan|mari kita|saya sedang|sedang (?:memeriksa|mengecek|menganalisis|membaca|memproses|mencari|menyiapkan|membuat|memperbarui)|sekarang saya akan|baik,? saya akan|oke,? saya akan|langkah berikutnya|i['’]?ll\b|i will\b|let me\b|i am (?:going to|checking|analyzing|reading|updating|searching|preparing|reviewing)|checking\b|searching\b|analyzing\b|reading\b|updating\b|now i['’]?ll\b|next,? i['’]?ll\b|sure,? let me\b|got it[.,!]? (?:i['’]?ll|let me)\b)/i;

const CONCLUSION_LINE_RE =
  /^(?:#{1,6}\s*)?(?:\*\*)?(?:kesimpulan|ringkasan|inti|hasil|rekomendasi|keputusan|solusi|status|tl;?dr|conclusion|summary|key takeaway|takeaway|result|decision|recommendation|fix|final answer|bottom line|selesai|berhasil|done)\b/i;

function stripGenUiPlainText(text, collapseSandboxLinks = false) {
  let out = String(text || "");
  out = out.replace(INLINE_SVG_RE, "");
  out = out.replace(GENUI_CTRL_LINE_RE, "");
  out = out.replace(GENUI_INLINE_CTRL_RE, "");
  out = out.replace(GENUI_SELF_CLOSING_RE, "");
  out = out.replace(GENUI_PAIR_TAG_RE, "");
  if (collapseSandboxLinks) {
    out = out.replace(SANDBOX_LINK_RE, "$1 [sandbox]");
  }
  out = out.replace(/[ \t]+\n/g, "\n");
  out = out.replace(/\n{3,}/g, "\n\n");
  return out;
}

export function stripGenUiMarkup(text, options = {}) {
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

export function isIntermediateNarration(text) {
  const src = String(text || "").trim();
  if (!src) return true;
  if (src.length > 420) return false;
  if (/```|~~~/.test(src)) return false;
  if (/^#{1,3}\s+/m.test(src)) return false;
  if (NARRATION_START_RE.test(src)) return true;
  return false;
}

export function mergeConsecutiveTurns(messages, options = {}) {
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

export function applyRoleFilter(messages, roleMode = "both") {
  const src = Array.isArray(messages) ? messages : [];
  if (roleMode === "assistant_only") {
    return src.filter((m) => m.role === "assistant");
  }
  return src;
}

function cleanSingleLine(str) {
  return String(str || "")
    .replace(/\s+/g, " ")
    .replace(/^[-*•]\s+/, "")
    .replace(/^#{1,6}\s+/, "")
    .trim();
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

export function extractTurnDigest(text, maxChars = 200) {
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

  const lines = textOnly
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^---+$/.test(l));

  if (!lines.length) {
    return codeLangs.length ? `[Kode: ${codeLangs.slice(0, 3).join(", ")}]` : "";
  }

  // Prioritaskan baris kesimpulan/keputusan/hasil jika ada
  const conclusionLines = lines.filter((l) => CONCLUSION_LINE_RE.test(l));
  let pick = "";

  if (conclusionLines.length) {
    const firstIdx = lines.indexOf(conclusionLines[0]);
    const gathered = [cleanSingleLine(conclusionLines[0])];
    if (firstIdx !== -1 && firstIdx + 1 < lines.length) {
      const next = cleanSingleLine(lines[firstIdx + 1]);
      if (next && next.length > 8) gathered.push(next);
    }
    pick = gathered.join(" — ");
  } else if (lines.length === 1) {
    pick = cleanSingleLine(lines[0]);
  } else {
    // Ambil inti kalimat awal (topik) + kalimat terakhir (hasil) jika panjang
    const first = cleanSingleLine(lines[0]);
    const last = cleanSingleLine(lines[lines.length - 1]);
    if (first && last && first !== last && first.length + last.length > budget * 0.85) {
      const half = Math.max(40, Math.floor(budget * 0.5));
      pick = `${clipAtBoundary(first, half)} … ${clipAtBoundary(last, budget - half)}`;
    } else {
      pick = lines.map(cleanSingleLine).join(" ");
    }
  }

  let result = clipAtBoundary(pick, budget);
  if (codeLangs.length) {
    result += ` [kode: ${codeLangs.slice(0, 2).join(", ")}${codeLangs.length > 2 ? ", +" + (codeLangs.length - 2) : ""}]`;
  }
  return result;
}

import { splitSegments } from "./code-filter.js";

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

export function buildPinnedStatusCard(turns, options = {}) {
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

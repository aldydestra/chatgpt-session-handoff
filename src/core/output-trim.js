import { getUnclosedFence } from "./code-filter.js";
import { formatNumber } from "./utils.js";

export function findBreakBefore(str, idx) {
  const minIdx = Math.floor(idx * 0.75);
  const nl = str.lastIndexOf("\n", idx);
  if (nl >= minIdx) return nl;
  const sp = str.lastIndexOf(" ", idx);
  if (sp >= minIdx) return sp;
  return idx;
}

export function findBreakAfter(str, idx) {
  const maxIdx = Math.min(str.length, idx + Math.floor((str.length - idx) * 0.25));
  const nl = str.indexOf("\n", idx);
  if (nl !== -1 && nl <= maxIdx) return nl + 1;
  const sp = str.indexOf(" ", idx);
  if (sp !== -1 && sp <= maxIdx) return sp + 1;
  return idx;
}

export function applyLongOutputFilter(text, mode, maxChars) {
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

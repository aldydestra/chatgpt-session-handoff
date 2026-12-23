export function splitSegments(text) {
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

export function getUnclosedFence(str) {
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

export function applyCodeFilter(segments, mode, opts = {}) {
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

export function getCodeBlockIdentity(seg) {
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

export function applySupersededCodeDedupe(parsedMessages, options = {}) {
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

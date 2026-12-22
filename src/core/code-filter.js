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

import { estimateTokens, formatNumber } from "./utils.js";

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

export function splitMarkdownIntoParts(markdown, options = {}) {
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

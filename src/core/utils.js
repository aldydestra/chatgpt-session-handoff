export const PRESETS = {
  balanced: {
    id: "balanced",
    label: "Balanced Handoff",
    description: "2 pesan berkode terakhir + pangkas output >1.500 kar (65%/35%)",
    handoff: true,
    lastN: "",
    codeMode: "recent",
    codeRecent: 2,
    codeLines: 20,
    trimEnabled: true,
    trimChars: 1500,
    trimMode: "head_tail",
    trimAssistantOnly: true,
  },
  coding: {
    id: "coding",
    label: "Coding Debug",
    description: "Semua blok kode utuh + pangkas teks panjang >2.500 kar",
    handoff: true,
    lastN: "",
    codeMode: "keep",
    codeRecent: 2,
    codeLines: 20,
    trimEnabled: true,
    trimChars: 2500,
    trimMode: "head_tail",
    trimAssistantOnly: true,
  },
  compact: {
    id: "compact",
    label: "Ultra-Compact",
    description: "30 pesan terakhir, hapus semua kode, pangkas >800 kar",
    handoff: true,
    lastN: "30",
    codeMode: "strip",
    codeRecent: 0,
    codeLines: 15,
    trimEnabled: true,
    trimChars: 800,
    trimMode: "head",
    trimAssistantOnly: true,
  },
};

export function stripCitations(str) {
  return String(str || "").replace(/\u3010[^\u3011]*\u3011/g, "");
}

export function sanitizeFilename(name) {
  return (
    String(name || "")
      .replace(/[<>:"/\\|?*]/g, "_")
      .replace(/^[. ]+|[. ]+$/g, "")
      .slice(0, 80) || "untitled"
  );
}

export function estimateTokens(text) {
  return Math.round(String(text || "").length / 4);
}

export function formatNumber(num) {
  return Number(num || 0).toLocaleString("id-ID");
}

export function downloadFile(content, filename, mime) {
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

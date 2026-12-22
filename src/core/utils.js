export const PRESETS = {
  full: {
    id: "full",
    label: "Full",
    description: "Arsip mentah utuh tanpa filter",
    handoff: false,
    pinnedStatus: false,
    roleMode: "both",
    stripGenUi: false,
    collapseSandbox: false,
    mergeAssistant: false,
    skipNarration: false,
    digestEarlier: false,
    recentFullTurns: 0,
    digestMaxChars: 220,
    protectLastAssistant: 0,
    lastN: "",
    codeMode: "keep",
    codeRecent: 2,
    codeLines: 20,
    trimEnabled: false,
    trimChars: 2500,
    trimMode: "head_tail",
    trimAssistantOnly: true,
  },
  upper_balance: {
    id: "upper_balance",
    label: "Upper Balance",
    description: "Handoff mendalam: status card + ringkas awal + 24 turn terbaru & semua kode utuh",
    handoff: true,
    pinnedStatus: true,
    roleMode: "both",
    stripGenUi: true,
    collapseSandbox: true,
    mergeAssistant: true,
    skipNarration: true,
    digestEarlier: true,
    recentFullTurns: 24,
    digestMaxChars: 280,
    protectLastAssistant: 24,
    lastN: "",
    codeMode: "keep",
    codeRecent: 6,
    codeLines: 24,
    trimEnabled: false,
    trimChars: 4000,
    trimMode: "head_tail",
    trimAssistantOnly: true,
  },
  balanced: {
    id: "balanced",
    label: "Balance",
    description: "Seimbang harian: status card + ringkas awal + 10 turn terbaru utuh, kode 3 turn terakhir",
    handoff: true,
    pinnedStatus: true,
    roleMode: "both",
    stripGenUi: true,
    collapseSandbox: true,
    mergeAssistant: true,
    skipNarration: true,
    digestEarlier: true,
    recentFullTurns: 10,
    digestMaxChars: 220,
    protectLastAssistant: 10,
    lastN: "",
    codeMode: "recent",
    codeRecent: 3,
    codeLines: 20,
    trimEnabled: true,
    trimChars: 2500,
    trimMode: "head_tail",
    trimAssistantOnly: true,
  },
  lower_balance: {
    id: "lower_balance",
    label: "Lower Balance",
    description: "Status card + ringkas konteks awal + 6 turn terbaru mendalam, kode 1 turn terakhir",
    handoff: true,
    pinnedStatus: true,
    roleMode: "both",
    stripGenUi: true,
    collapseSandbox: true,
    mergeAssistant: true,
    skipNarration: true,
    digestEarlier: true,
    recentFullTurns: 6,
    digestMaxChars: 170,
    protectLastAssistant: 6,
    lastN: "",
    codeMode: "recent",
    codeRecent: 1,
    codeLines: 16,
    trimEnabled: true,
    trimChars: 1500,
    trimMode: "head_tail",
    trimAssistantOnly: true,
  },
  ultra_compact: {
    id: "ultra_compact",
    label: "Ultra-Compact",
    description: "Efisiensi maksimal: Assistant-only, status card + ringkas awal + 2 turn terbaru dilindungi",
    handoff: true,
    pinnedStatus: true,
    roleMode: "assistant_only",
    stripGenUi: true,
    collapseSandbox: true,
    mergeAssistant: true,
    skipNarration: true,
    digestEarlier: true,
    recentFullTurns: 2,
    digestMaxChars: 140,
    protectLastAssistant: 2,
    lastN: "",
    codeMode: "recent",
    codeRecent: 1,
    codeLines: 12,
    trimEnabled: true,
    trimChars: 1200,
    trimMode: "head_tail",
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

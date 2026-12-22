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
    label: "Deep",
    description: "Handoff mendalam: status card + ringkas awal + 36 turn terbaru & semua kode utuh",
    handoff: true,
    pinnedStatus: true,
    roleMode: "both",
    stripGenUi: true,
    collapseSandbox: true,
    mergeAssistant: true,
    skipNarration: true,
    digestEarlier: true,
    recentFullTurns: 36,
    digestMaxChars: 300,
    protectLastAssistant: 36,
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
    label: "Balanced",
    description: "Seimbang harian: status card + ringkas awal + 18 turn terbaru & semua kode utuh",
    handoff: true,
    pinnedStatus: true,
    roleMode: "both",
    stripGenUi: true,
    collapseSandbox: true,
    mergeAssistant: true,
    skipNarration: true,
    digestEarlier: true,
    recentFullTurns: 18,
    digestMaxChars: 240,
    protectLastAssistant: 18,
    lastN: "",
    codeMode: "keep",
    codeRecent: 4,
    codeLines: 20,
    trimEnabled: false,
    trimChars: 3000,
    trimMode: "head_tail",
    trimAssistantOnly: true,
  },
  lower_balance: {
    id: "lower_balance",
    label: "Compact",
    description: "Ringkas terarah: status card + ringkas awal + 8 turn terbaru utuh, kode 2 turn terakhir",
    handoff: true,
    pinnedStatus: true,
    roleMode: "both",
    stripGenUi: true,
    collapseSandbox: true,
    mergeAssistant: true,
    skipNarration: true,
    digestEarlier: true,
    recentFullTurns: 8,
    digestMaxChars: 200,
    protectLastAssistant: 8,
    lastN: "",
    codeMode: "recent",
    codeRecent: 2,
    codeLines: 18,
    trimEnabled: true,
    trimChars: 2000,
    trimMode: "head_tail",
    trimAssistantOnly: true,
  },
  ultra_compact: {
    id: "ultra_compact",
    label: "Brief",
    description: "Super ringkas siap lanjut: status card + ringkas awal + 4 turn (User+Assistant) & kode terbaru",
    handoff: true,
    pinnedStatus: true,
    roleMode: "both",
    stripGenUi: true,
    collapseSandbox: true,
    mergeAssistant: true,
    skipNarration: true,
    digestEarlier: true,
    recentFullTurns: 4,
    digestMaxChars: 160,
    protectLastAssistant: 4,
    lastN: "",
    codeMode: "recent",
    codeRecent: 1,
    codeLines: 14,
    trimEnabled: true,
    trimChars: 1500,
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

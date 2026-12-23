import test from "node:test";
import assert from "node:assert/strict";

import { PRESETS, stripCitations, sanitizeFilename, estimateTokens } from "../src/core/utils.js";
import { parseConversationId, parseManualIds } from "../src/core/api.js";
import { extractActiveMessages } from "../src/core/branch.js";
import { splitSegments, getUnclosedFence, applyCodeFilter } from "../src/core/code-filter.js";
import { applyLongOutputFilter } from "../src/core/output-trim.js";
import { buildMarkdown } from "../src/core/markdown.js";
import {
  stripGenUiMarkup,
  isIntermediateNarration,
  mergeConsecutiveTurns,
  applyRoleFilter,
  extractTurnDigest,
  buildPinnedStatusCard,
} from "../src/core/context-optimizer.js";
import {
  parseRetryAfterMs,
  computeBackoffMs,
  createRateLimitedFetcher,
} from "../src/core/rate-limiter.js";
import { createCheckpointStore } from "../src/core/checkpoint.js";
import { createBatchZipWriter } from "../src/exporters/batch-zip.js";

test("parseConversationId supports standard and project paths", () => {
  assert.equal(
    parseConversationId("/c/673a1b2c-1234-5678-90ab-cdef12345678"),
    "673a1b2c-1234-5678-90ab-cdef12345678"
  );
  assert.equal(
    parseConversationId("/g/g-p-abc123/c/673a1b2c-1234-5678-90ab-cdef12345678"),
    "673a1b2c-1234-5678-90ab-cdef12345678"
  );
  assert.equal(parseConversationId("/"), null);
});

test("parseManualIds extracts unique IDs from URLs and raw UUIDs", () => {
  const input = `
    https://chatgpt.com/c/11111111-2222-3333-4444-555555555555
    https://chatgpt.com/g/g-p-xyz/c/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee,
    11111111-2222-3333-4444-555555555555
    not-an-id
  `;
  assert.deepEqual(parseManualIds(input), [
    "11111111-2222-3333-4444-555555555555",
    "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  ]);
});

test("utils stripCitations, sanitizeFilename, estimateTokens", () => {
  assert.equal(stripCitations("Halo \u30101:2\u2020source\u3011 dunia"), "Halo  dunia");
  assert.equal(sanitizeFilename("  test/file:name?.md  "), "test_file_name_.md");
  assert.equal(sanitizeFilename(""), "untitled");
  assert.equal(estimateTokens("12345678"), 2);
});

test("extractActiveMessages follows only current_node -> parent chain", () => {
  const data = {
    current_node: "n4",
    mapping: {
      n1: {
        id: "n1",
        parent: null,
        children: ["n2", "n3"],
        message: { author: { role: "user" }, content: { content_type: "text", parts: ["Pertanyaan awal"] } },
      },
      n2: {
        id: "n2",
        parent: "n1",
        children: [],
        message: { author: { role: "assistant" }, recipient: "all", content: { content_type: "text", parts: ["Cabang lama"] } },
      },
      n3: {
        id: "n3",
        parent: "n1",
        children: ["n4"],
        message: { author: { role: "assistant" }, recipient: "all", content: { content_type: "text", parts: ["Cabang aktif"] } },
      },
      n4: {
        id: "n4",
        parent: "n3",
        children: [],
        message: {
          author: { role: "user" },
          content: { content_type: "text", parts: ["Lanjutan", { content_type: "image_asset_pointer" }] },
          metadata: { attachments: [{ name: "spec.pdf" }] },
        },
      },
    },
  };

  const msgs = extractActiveMessages(data);
  assert.equal(msgs.length, 3);
  assert.equal(msgs[0].text, "Pertanyaan awal");
  assert.equal(msgs[1].text, "Cabang aktif");
  assert.match(msgs[2].text, /\[Gambar terlampir\]/);
  assert.match(msgs[2].text, /\[File terlampir: spec\.pdf\]/);
});

test("splitSegments handles nested and unclosed code fences", () => {
  const sample = ["Intro", "````markdown", "```js", "console.log('hi');", "```", "````", "Outro"].join("\n");
  const segs = splitSegments(sample);
  assert.equal(segs.length, 3);
  assert.equal(segs[1].type, "code");
  assert.equal(segs[1].lang, "markdown");
  assert.equal(segs[1].lineCount, 3);
  assert.equal(getUnclosedFence("```py\nprint(1)"), "```");
  assert.equal(getUnclosedFence("```py\nprint(1)\n```"), null);
});

test("applyCodeFilter supports strip and truncate modes", () => {
  const codeBlock = ["```js", ...Array.from({ length: 30 }, (_, i) => `const x${i} = ${i};`), "```"].join("\n");
  const segs = splitSegments(codeBlock);

  const stripped = applyCodeFilter(segs, "strip");
  assert.equal(stripped.removed, 1);
  assert.match(stripped.text, /30 baris dihapus/);

  const truncated = applyCodeFilter(segs, "truncate", { maxCodeLines: 10 });
  assert.equal(truncated.truncated, 1);
  assert.match(truncated.text, /20 baris kode dipotong/);
});

test("applyLongOutputFilter trims head_tail and rebalances unclosed fences", () => {
  const text = "Awal.\n```js\n" + "line of code\n".repeat(120) + "```\nAkhir.";
  const res = applyLongOutputFilter(text, "head_tail", 300);
  assert.equal(res.trimmed, true);
  assert.match(res.text, /karakter di tengah dipotong/);
  assert.equal(getUnclosedFence(res.text), null);
});

test("buildMarkdown applies PRESETS.balanced and reports savings", () => {
  const messages = [
    { role: "user", text: "Buatkan fungsi parser" },
    { role: "assistant", text: "```js\n" + "const a = 1;\n".repeat(50) + "```" },
    { role: "user", text: "Lanjut optimasi" },
    { role: "assistant", text: "Penjelasan panjang. ".repeat(150) },
    { role: "user", text: "Tambahkan test" },
    { role: "assistant", text: "```js\nassert.ok(true);\n```" },
  ];
  const meta = { title: "Demo Chat", dateStr: "2026-12-22 06:00 UTC" };
  const raw = buildMarkdown(meta, messages, PRESETS.balanced, false);
  const filtered = buildMarkdown(meta, messages, PRESETS.balanced, true);

  assert.ok(filtered.md.length < raw.md.length);
  assert.equal(filtered.removedCode, 0);
  assert.equal(filtered.recentFullCount, 6);
});

test("rate-limiter parses Retry-After and retries HTTP 429 adaptively", async () => {
  assert.equal(parseRetryAfterMs("5"), 5000);
  assert.equal(parseRetryAfterMs("2.5"), 2500);
  assert.equal(computeBackoffMs(0, { retryAfterMs: 3000, randomFn: () => 0 }), 3000);

  let calls = 0;
  const sleeps = [];
  const retries = [];

  const fetcher = createRateLimitedFetcher({
    baseDelayMs: 500,
    maxRetries: 3,
    randomFn: () => 0,
    sleepImpl: async (ms) => sleeps.push(ms),
    onRetry: (info) => retries.push(info),
    fetchImpl: async () => {
      calls++;
      if (calls === 1) {
        return {
          ok: false,
          status: 429,
          headers: { get: (k) => (k === "retry-after" ? "2" : null) },
        };
      }
      return { ok: true, status: 200, headers: { get: () => null } };
    },
  });

  const resp = await fetcher.request("/backend-api/conversation/abc");
  assert.equal(resp.ok, true);
  assert.equal(calls, 2);
  assert.equal(sleeps[0], 2000);
  assert.equal(retries.length, 1);
  assert.ok(fetcher.getCurrentDelayMs() > 500);
});

test("checkpoint store persists exported/failed ids and resumes pending items", () => {
  const backing = new Map();
  const storage = {
    getItem: (k) => (backing.has(k) ? backing.get(k) : null),
    setItem: (k, v) => backing.set(k, v),
    removeItem: (k) => backing.delete(k),
  };

  const cp1 = createCheckpointStore({ storage, key: "test_cp" });
  cp1.markExported("id-1");
  cp1.markFailed("id-2", "Chat 2", "HTTP 500");

  // Reload from storage
  const cp2 = createCheckpointStore({ storage, key: "test_cp" });
  assert.equal(cp2.isExported("id-1"), true);
  assert.equal(cp2.isExported("id-2"), false);

  const pending = cp2.getPending([
    { id: "id-1", title: "Chat 1" },
    { id: "id-2", title: "Chat 2" },
    { id: "id-3", title: "Chat 3" },
  ]);
  assert.deepEqual(
    pending.map((p) => p.id),
    ["id-2", "id-3"]
  );
  assert.equal(cp2.getSummary().exportedCount, 1);
  assert.equal(cp2.getSummary().failedCount, 1);

  cp2.clear();
  assert.equal(cp2.getSummary().exportedCount, 0);
});

test("batch-zip writer resets memory buffer between batches (no exponential growth)", async () => {
  const saved = [];
  const writer = createBatchZipWriter({
    batchSize: 2,
    filePrefix: "test-export",
    downloadBlob: async (blob, filename) => {
      saved.push({ filename, size: blob.size });
    },
  });

  const payload = "x".repeat(2000);
  await writer.addConversation([{ path: "markdown/c1.md", data: payload }]);
  await writer.addConversation([{ path: "markdown/c2.md", data: payload }]);
  await writer.addConversation([{ path: "markdown/c3.md", data: payload }]);
  await writer.addConversation([{ path: "markdown/c4.md", data: payload }]);
  await writer.flush();

  assert.equal(saved.length, 2);
  assert.equal(saved[0].filename, "test-export-part-01.zip");
  assert.equal(saved[1].filename, "test-export-part-02.zip");
  // Ukuran batch ke-2 HARUS sama dengan batch ke-1 (tidak menumpuk seperti bug eileenthg)
  assert.equal(saved[0].size, saved[1].size);
  assert.equal(writer.getPendingCount(), 0);
});

import { redactSensitiveText } from "../src/core/redactor.js";
import { getDict, normalizeLang } from "../src/core/i18n.js";

test("redactor masks API keys, JWTs, env secrets, and emails", () => {
  const fakeOpenAi = "sk-proj-" + "A".repeat(28);
  const fakeGithub = "ghp_" + "B".repeat(24);
  const fakeJwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature123456";
  const sample = [
    `Key: ${fakeOpenAi}`,
    `GH: ${fakeGithub}`,
    `JWT: ${fakeJwt}`,
    `API_KEY=super_secret_value_12345`,
    `Contact: user.demo@example.com`,
  ].join("\n");

  const off = redactSensitiveText(sample, { enabled: false });
  assert.equal(off.count, 0);
  assert.equal(off.text, sample);

  const on = redactSensitiveText(sample, { enabled: true });
  assert.ok(on.count >= 5);
  assert.ok(!on.text.includes(fakeOpenAi));
  assert.ok(!on.text.includes(fakeGithub));
  assert.ok(!on.text.includes(fakeJwt));
  assert.ok(!on.text.includes("super_secret_value_12345"));
  assert.ok(!on.text.includes("user.demo@example.com"));
  assert.match(on.text, /\[REDACTED_API_KEY\]/);
  assert.match(on.text, /\[REDACTED_JWT\]/);
  assert.match(on.text, /API_KEY=\[REDACTED_SECRET\]/);
  assert.match(on.text, /\[REDACTED_EMAIL\]/);
});

test("buildMarkdown supports lang=en and redactEnabled=true", () => {
  const msgs = [{ role: "user", text: "Email saya dev@example.org dan API_KEY=mysecretkey12345" }];
  const out = buildMarkdown(
    { title: "Privacy Test", dateStr: "2026-12-22 07:00 UTC" },
    msgs,
    { lang: "en", handoff: true, redactEnabled: true },
    true
  );
  assert.equal(out.redactedCount, 2);
  assert.match(out.md, /Below is the previous conversation history/);
  assert.match(out.md, /\*\*Started:\*\*/);
  assert.match(out.md, /\[REDACTED_EMAIL\]/);
  assert.match(out.md, /\[REDACTED_SECRET\]/);
});

test("i18n dictionaries have matching keys for id and en", () => {
  assert.equal(normalizeLang("en"), "en");
  assert.equal(normalizeLang("other"), "id");
  const idKeys = Object.keys(getDict("id")).sort();
  const enKeys = Object.keys(getDict("en")).sort();
  assert.deepEqual(idKeys, enKeys);
});

test("stripGenUiMarkup removes GenUI/JSX and SVG while preserving text and code", () => {
  const sample = [
    '<row><box><title>Status</title><text>Berhasil dibangun</text></box><spacer/></row>',
    '{#each items as item}<badge>OK</badge>{/each}',
    '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>',
    '[Unduh laporan](sandbox:/mnt/data/report.pdf)',
    '```html',
    '<card><text>Jangan disentuh</text></card>',
    '```',
  ].join("\n");

  const res = stripGenUiMarkup(sample, { collapseSandboxLinks: true });
  assert.ok(res.removedChars > 50);
  assert.ok(res.text.includes("Status"));
  assert.ok(res.text.includes("Berhasil dibangun"));
  assert.ok(res.text.includes("Unduh laporan [sandbox]"));
  assert.ok(!res.text.includes("<row>"));
  assert.ok(!res.text.includes("<svg"));
  assert.ok(!res.text.includes("{#each"));
  // Code block must stay intact
  assert.ok(res.text.includes("<card><text>Jangan disentuh</text></card>"));
});

test("mergeConsecutiveTurns merges Assistant nodes and skips intermediate narration", () => {
  const msgs = [
    { role: "user", text: "Periksa file config" },
    { role: "assistant", text: "Saya akan memeriksa file config sekarang." },
    { role: "assistant", text: "Sedang membaca struktur direktori..." },
    { role: "assistant", text: "Hasil: konfigurasi valid dan tidak ada error." },
    { role: "user", text: "Lanjut deploy" },
    { role: "assistant", text: "I'll run the checks now." },
  ];

  assert.equal(isIntermediateNarration("Saya akan memeriksa file config sekarang."), true);
  assert.equal(isIntermediateNarration("Hasil: konfigurasi valid."), false);

  const res = mergeConsecutiveTurns(msgs, { mergeAssistant: true, skipNarration: true });
  assert.equal(res.turns.length, 4);
  assert.equal(res.skippedNarration, 2);
  assert.equal(res.turns[1].text, "Hasil: konfigurasi valid dan tidak ada error.");
  // When all segments in a turn look like narration, keep the last one safely
  assert.equal(res.turns[3].text, "I'll run the checks now.");
});

test("applyRoleFilter supports assistant_only", () => {
  const msgs = [
    { role: "user", text: "Q1" },
    { role: "assistant", text: "A1" },
    { role: "user", text: "Q2" },
    { role: "assistant", text: "A2" },
  ];
  const filtered = applyRoleFilter(msgs, "assistant_only");
  assert.equal(filtered.length, 2);
  assert.deepEqual(filtered.map((m) => m.text), ["A1", "A2"]);
});

test("extractTurnDigest prioritizes conclusion lines and summarizes code", () => {
  const text = [
    "Kita sudah menguji beberapa pendekatan untuk optimasi export.",
    "```js",
    "const x = 1;",
    "const y = 2;",
    "```",
    "**Kesimpulan:** Menggunakan Two-Zone Handoff menghemat token tanpa mengorbankan konteks terbaru.",
  ].join("\n");
  const digest = extractTurnDigest(text, 160);
  assert.match(digest, /Kesimpulan/i);
  assert.match(digest, /\[kode: js \(2L\)\]/);
});

test("redactor masks customTerms case-insensitively", () => {
  const res = redactSensitiveText("Project ClaspDeck memakai domain internal.local", {
    enabled: true,
    customTerms: "claspdeck, internal.local",
  });
  assert.equal(res.counts.custom, 2);
  assert.ok(!res.text.includes("ClaspDeck"));
  assert.ok(!res.text.includes("internal.local"));
  assert.match(res.text, /\[REDACTED_CUSTOM\]/);
});

test("Two-Zone Handoff digests earlier turns and protects recent full-depth replies across 5 presets", () => {
  assert.deepEqual(
    Object.keys(PRESETS),
    ["full", "upper_balance", "balanced", "lower_balance", "ultra_compact"]
  );

  const longFinalReply = "Jawaban akhir sangat penting. " + "Detail arsitektur lengkap. ".repeat(80);
  const msgs = [];
  for (let i = 1; i <= 10; i++) {
    msgs.push({ role: "user", text: `Pertanyaan ke-${i}` });
    msgs.push({ role: "assistant", text: `<box><text>${"Penjelasan awal panjang. ".repeat(15)}Kesimpulan turn ${i}: selesai.</text></box>` });
  }
  msgs.push({ role: "user", text: "Instruksi final" });
  msgs.push({ role: "assistant", text: longFinalReply });

  const meta = { title: "Two Zone Test", dateStr: "2026-12-22 10:00 UTC" };
  const fullOut = buildMarkdown(meta, msgs, PRESETS.full, true);
  const ultraOut = buildMarkdown(meta, msgs, PRESETS.ultra_compact, true);

  assert.equal(fullOut.earlyDigestCount, 0);
  assert.ok(ultraOut.earlyDigestCount > 0);
  assert.equal(ultraOut.recentFullCount, 4);
  assert.ok(ultraOut.genUiRemovedChars > 0);
  assert.match(ultraOut.md, /Ringkasan Konteks Awal/);
  assert.match(ultraOut.md, /Konteks Terbaru/);
  // Final long Assistant reply MUST be protected intact (not dropped/trimmed!)
  assert.ok(ultraOut.md.includes(longFinalReply.trim()));
  assert.ok(ultraOut.md.length < fullOut.md.length);
});

test("stripGenUiMarkup handles nested braces, arrow functions, and ternary > without leaks", () => {
  const src = [
    '{#each [{name:"Idle",v:185.66,max:220},{name:"Gap",v:37.67,max:30}] as m}',
    '<row align="center">',
    '  <badge color={m.v>m.max?"danger":"success"}>{m.v} / {m.max}</badge>',
    '  <bar color={m.v>m.max?"#dc5656":"#26966c"} radius="sm"/>',
    '  <button onClick={()=>GenUI.copy("05bf6dc8")}>Salin SHA-256</button>',
    '  <text>{m.v>m.max?"REVIEW":"PASS"}</text>',
    '</row>',
    '{/each}',
    'Hasil akhir tetap utuh dan terbaca.',
    '```js',
    'const keep = () => GenUI.copy("code-block-must-stay");',
    '```',
  ].join("\n");

  const res = stripGenUiMarkup(src, { collapseSandboxLinks: true });
  assert.ok(!res.text.includes("GenUI.copy(\"05bf6dc8\")"));
  assert.ok(!res.text.includes("radius=\"sm\""));
  assert.ok(!res.text.includes("m.max?"));
  assert.ok(!res.text.includes("{#each"));
  assert.ok(!res.text.includes("] as m}"));
  assert.ok(res.text.includes("Hasil akhir tetap utuh dan terbaca."));
  assert.ok(res.text.includes("GenUI.copy(\"code-block-must-stay\")"));
});

test("extractTurnDigest skips narration, table headers, and sandbox download labels", () => {
  const text = [
    "Saya akan melanjutkan pengecekan sekarang.",
    "| Pemeriksaan | Hasil |",
    "| --- | --- |",
    "Download Precheck Evidence [sandbox]",
    "**Keputusan:** Gate diagnostic binary identity resmi ditutup sebagai PASS (431/431 tes).",
  ].join("\n");
  const digest = extractTurnDigest(text, 200);
  assert.ok(!digest.includes("Saya akan"));
  assert.ok(!digest.includes("| Pemeriksaan |"));
  assert.ok(!digest.includes("Download Precheck Evidence"));
  assert.match(digest, /Keputusan.*PASS/i);
});

test("Two-Zone presets keep recentFullTurns un-trimmed and collapse sandbox links", () => {
  assert.equal(PRESETS.upper_balance.collapseSandbox, true);
  assert.equal(PRESETS.balanced.collapseSandbox, true);
  assert.equal(PRESETS.balanced.protectLastAssistant, PRESETS.balanced.recentFullTurns);
  assert.equal(PRESETS.lower_balance.protectLastAssistant, PRESETS.lower_balance.recentFullTurns);
  assert.equal(PRESETS.ultra_compact.protectLastAssistant, PRESETS.ultra_compact.recentFullTurns);

  const msgs = [];
  for (let i = 1; i <= 8; i++) {
    msgs.push({ role: "user", text: `Prompt ${i}` });
    msgs.push({ role: "assistant", text: `Jawaban ke-${i}. ` + "Isi teknis lengkap. ".repeat(110) });
  }
  const meta = { title: "Recent Protect Test", dateStr: "2026-12-22 10:00 UTC" };
  const ultra = buildMarkdown(meta, msgs, PRESETS.ultra_compact, true);
  assert.equal(ultra.trimmedMsgs, 0);
  assert.equal(PRESETS.ultra_compact.recentFullTurns, 4);
  assert.match(ultra.md, /4 terbaru utuh/);
  assert.match(ultra.md, /Konteks Terbaru \(4 turn — detail penuh\)/);

  // When a user manually lowers protectLastAssistant, header labels must stay honest
  const manualTrim = buildMarkdown(
    meta,
    msgs,
    { ...PRESETS.ultra_compact, protectLastAssistant: 1 },
    true
  );
  assert.ok(manualTrim.trimmedMsgs > 0);
  assert.match(manualTrim.md, /dipotong/);
  assert.ok(!manualTrim.md.includes("detail penuh"));
});

test("stripGenUiMarkup removes bare Svelte/GenUI template interpolation placeholders (v0.7.2)", () => {
  const src = [
    "{m.name}",
    "{m.v}{m.unit} / {m.max}{m.unit}",
    "{(m.v/m.max*100).toFixed(1)}% dari budget",
    "{gate}",
    "{Object.values(checked).filter(Boolean).length}/16 PASS",
    "{s[0]}",
    "{a.hash}",
    "Status akhir: semua gate utama lulus.",
    "```js",
    "const label = `${m.name}: {gate}`;",
    "```",
  ].join("\n");

  const res = stripGenUiMarkup(src);
  const outsideCode = res.text.split("```")[0];
  assert.ok(!outsideCode.includes("{m.name}"));
  assert.ok(!outsideCode.includes("{m.v}"));
  assert.ok(!outsideCode.includes("dari budget"));
  assert.ok(!outsideCode.includes("{gate}"));
  assert.ok(!outsideCode.includes("Object.values"));
  assert.ok(!outsideCode.includes("{s[0]}"));
  assert.ok(!outsideCode.includes("{a.hash}"));
  assert.ok(outsideCode.includes("Status akhir: semua gate utama lulus."));
  assert.ok(res.text.includes("`${m.name}: {gate}`"));
});

test("buildPinnedStatusCard extracts latest versions, SHA-256, gates, and checkpoint (v0.8.0)", () => {
  const turns = [
    { role: "user", text: "Cek build RC1." },
    { role: "assistant", text: "Build RC1 selesai. Gate smoke test: BLOCKED karena dependency belum siap." },
    { role: "assistant", text: "Patch v0.8.0 selesai (SHA-256: a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6). Gate unit test: PASS (25/25)." },
  ];
  const card = buildPinnedStatusCard(turns, { lang: "id" });
  assert.match(card.markdown, /## Status Checkpoint Utama/);
  assert.match(card.markdown, /v0\.8\.0/);
  assert.match(card.markdown, /RC1/);
  assert.match(card.markdown, /a1b2c3d4e5f6a7b8/);
  assert.match(card.markdown, /PASS/);

  const meta = { title: "Pinned Status Test", dateStr: "2026-12-22 12:00 UTC" };
  const out = buildMarkdown(meta, turns, { ...PRESETS.balanced, pinnedStatus: true }, true);
  assert.equal(out.pinnedStatusActive, true);
  assert.match(out.md, /Status Checkpoint Utama/);
  assert.match(out.md, /Status card disematkan/);
});

test("stripGenUiMarkup preserves space between adjacent alphanumeric text across stripped tags (v0.8.1)", () => {
  const src = "<row><text>RC13.29 source integrity</text><text>534/534 PASS</text></row>";
  const res = stripGenUiMarkup(src);
  assert.equal(res.text, "RC13.29 source integrity 534/534 PASS");
});

test("presets follow a smooth ~2x geometric ladder with refined names and both-role Brief tier (v0.8.2)", () => {
  assert.equal(PRESETS.upper_balance.label, "Deep");
  assert.equal(PRESETS.balanced.label, "Balanced");
  assert.equal(PRESETS.lower_balance.label, "Compact");
  assert.equal(PRESETS.ultra_compact.label, "Brief");

  assert.equal(PRESETS.upper_balance.digestEarlier, true);
  assert.equal(PRESETS.upper_balance.recentFullTurns, 36);
  assert.equal(PRESETS.balanced.recentFullTurns, 18);
  assert.equal(PRESETS.lower_balance.recentFullTurns, 8);
  assert.equal(PRESETS.ultra_compact.recentFullTurns, 4);
  assert.equal(PRESETS.ultra_compact.roleMode, "both");
});

test("buildPinnedStatusCard sorts versions descending within each prefix group (v0.8.2)", () => {
  const turns = [
    { role: "assistant", text: "Checkpoints RC13.24, RC13.25, RC13.28 selesai." },
    { role: "assistant", text: "Baseline RC13.29 menuju target v1.0.0 (PASS 431/431)." },
  ];
  const card = buildPinnedStatusCard(turns, { lang: "en" });
  const m = card.markdown.match(/\*\*Versions \/ Hashes:\*\* (.+)/);
  assert.ok(m, "Versions / Hashes row should exist");
  assert.equal(m[1], "RC13.29 · RC13.28 · RC13.25 · RC13.24 · v1.0.0");
});

import { loadSettings, saveSettings, clearSettings } from "../src/core/settings.js";
import { splitMarkdownIntoParts } from "../src/core/chunker.js";
import { HANDOFF_TEMPLATES, buildHandoffPreamble } from "../src/core/markdown.js";

test("settings persistence: save/load/clear round-trip and invalid JSON fallback", () => {
  const map = new Map();
  const mockStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };

  assert.equal(loadSettings(mockStorage), null);
  assert.equal(
    saveSettings({ activePreset: "compact", handoffTemplate: "continue_coding", splitEnabled: true }, mockStorage),
    true
  );
  const loaded = loadSettings(mockStorage);
  assert.equal(loaded.activePreset, "compact");
  assert.equal(loaded.handoffTemplate, "continue_coding");
  assert.equal(loaded.splitEnabled, true);

  // Corrupt JSON returns null gracefully
  map.set("cge_ui_settings_v1", "{bad json");
  assert.equal(loadSettings(mockStorage), null);

  assert.equal(clearSettings(mockStorage), true);
  assert.equal(loadSettings(mockStorage), null);
});

test("handoff templates: all 5 templates generate distinct ID & EN preambles", () => {
  assert.equal(HANDOFF_TEMPLATES.length, 5);
  const enOutputs = new Set(HANDOFF_TEMPLATES.map((tpl) => buildHandoffPreamble(tpl, { isEn: true, hasFilters: true })));
  const idOutputs = new Set(HANDOFF_TEMPLATES.map((tpl) => buildHandoffPreamble(tpl, { isEn: false, hasFilters: true })));
  assert.equal(enOutputs.size, 5);
  assert.equal(idOutputs.size, 5);
  assert.ok(buildHandoffPreamble("continue_coding", { isEn: true }).includes("Continue coding"));
  assert.ok(buildHandoffPreamble("debug_audit", { isEn: false }).includes("debugger/reviewer"));
});

test("chunker: no split under threshold, clean fence-safe multi-part split with pinned status card", () => {
  const shortMd = "# Short\n\nHello world.";
  const single = splitMarkdownIntoParts(shortMd, { maxChars: 10000, title: "Short Chat" });
  assert.equal(single.isSplit, false);
  assert.equal(single.totalParts, 1);

  const codeBlock = "```js\n" + "const line = 1;\n".repeat(120) + "```";
  const bigSection = (n) => `### Turn ${n}\n\n` + "Penjelasan konteks penting. ".repeat(45) + "\n";
  const longMd = [bigSection(1), codeBlock, bigSection(2), bigSection(3), bigSection(4)].join("\n\n");
  const statusCard = "## Status Checkpoint Utama\n\n- **Versi:** v0.9.0";

  const res = splitMarkdownIntoParts(longMd, {
    maxChars: 2600,
    title: "Long Session",
    lang: "id",
    pinStatus: true,
    statusCard,
    baseName: "long_chat",
  });

  assert.equal(res.isSplit, true);
  assert.ok(res.totalParts >= 2);
  assert.ok(res.parts[0].content.includes("[Bagian 1/"));
  assert.ok(res.parts[res.parts.length - 1].content.includes("Bagian terakhir"));
  // Status card pinned on Part 2..N
  assert.ok(res.parts[1].content.includes("## Status Checkpoint Utama"));
  // Verify the code block was NOT sliced across parts
  const partWithCode = res.parts.find((p) => p.content.includes("```js"));
  assert.ok(partWithCode, "code block start must exist");
  const fenceCount = (partWithCode.content.match(/```/g) || []).length;
  assert.equal(fenceCount % 2, 0, "code fences inside each chunk must stay balanced");
});

import { readFileSync } from "node:fs";
import { fitOptionsToTokenBudget } from "../src/core/budget.js";
import { applySupersededCodeDedupe } from "../src/core/code-filter.js";

test("v1.0.0 regression fixture: branch, cleanup, constraints, active files, versions, redaction", () => {
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/sanitized-session.json", import.meta.url), "utf8"));
  const msgs = extractActiveMessages(fixture);

  // Branching edit n2_old must be excluded
  assert.ok(!msgs.some((m) => m.text.includes("cabang edit lama")));

  const meta = { title: fixture.title, dateStr: "2026-12-22 10:00 UTC" };
  const fullRes = buildMarkdown(meta, msgs, { ...PRESETS.full, lang: "id" }, true);
  const deepRes = buildMarkdown(meta, msgs, { ...PRESETS.upper_balance, lang: "id", redactEnabled: true, dedupeSupersededCode: true }, true);
  const balRes = buildMarkdown(meta, msgs, { ...PRESETS.balanced, lang: "id", redactEnabled: true, dedupeSupersededCode: true }, true);

  // Zero GenUI / SVG / template / sandbox leaks in optimized output
  assert.ok(!/<row>|<card>|<svg|\{#each\}|\{\/each\}|\{item\.name\}|sandbox:\/mnt/i.test(deepRes.md));

  // Secrets & email redacted
  assert.ok(!deepRes.md.includes("test@example.com"));
  assert.ok(!deepRes.md.includes("sk-1234567890abcdef1234567890abcdef"));

  // Status Card contains descending versions, constraints, and active files
  assert.ok(deepRes.md.includes("v1.0.0 · RC13.29 · RC13.28 · RC13.24"));
  assert.ok(deepRes.md.includes("Aturan tetap / batasan:"));
  assert.ok(deepRes.md.includes("Jangan ubah upstream/"));
  assert.ok(deepRes.md.includes("File aktif:"));
  assert.ok(deepRes.md.includes("src/core/context-optimizer.js"));

  // Superseded code detection kept latest version of helper.js and collapsed earlier ones
  assert.ok(deepRes.supersededCode >= 2);
  assert.ok(deepRes.md.includes("[Kode diperbarui:"));
  assert.ok(deepRes.md.includes("Math.max(0, val + 2)"));

  // Monotonic optimization across active compressed tiers on short fixture
  const compactRes = buildMarkdown(meta, msgs, { ...PRESETS.lower_balance, lang: "id", redactEnabled: true, dedupeSupersededCode: true }, true);
  const briefRes = buildMarkdown(meta, msgs, { ...PRESETS.ultra_compact, lang: "id", redactEnabled: true, dedupeSupersededCode: true }, true);
  assert.ok(fullRes.md.length > 0 && deepRes.md.length > 0);
  assert.ok(balRes.md.length <= deepRes.md.length);
  assert.ok(compactRes.md.length <= deepRes.md.length);
  assert.ok(briefRes.md.length < compactRes.md.length);
});

test("v1.0.0 superseded code dedupe collapses earlier identical function/file blocks", () => {
  const msgs = [
    { role: "assistant", text: "Draft 1:\n```js\n// src/app.js\nexport function run() { return 1; }\n```" },
    { role: "assistant", text: "Draft 2:\n```js\n// src/app.js\nexport function run() { return 2; }\n```" },
  ];
  const parsed = msgs.map((m) => ({ ...m, segments: splitSegments(m.text) }));
  const { parsedMessages, superseded } = applySupersededCodeDedupe(parsed, { lang: "en" });
  assert.equal(superseded, 1);
  assert.ok(parsedMessages[0].segments.some((s) => s.content.includes("Superseded code")));
  assert.ok(parsedMessages[1].segments.some((s) => s.content.includes("return 2;")));
});

test("v1.0.0 fitOptionsToTokenBudget steps down options to meet target budget", () => {
  const msgs = Array.from({ length: 24 }, (_, i) => ({
    role: i % 2 === 0 ? "user" : "assistant",
    text: `Turn ${i + 1}: ` + "Detail penting mengenai arsitektur modul dan pengujian regresi. ".repeat(18) + (i % 4 === 1 ? "\n```js\n" + "const v = 1;\n".repeat(40) + "```" : ""),
  }));
  const meta = { title: "Budget Test", dateStr: "2026-12-23 00:00 UTC" };
  const base = { ...PRESETS.full, lang: "en" };

  const rawTokens = buildMarkdown(meta, msgs, base, true).estTokens;
  assert.ok(rawTokens > 1500);

  const fit = fitOptionsToTokenBudget(meta, msgs, base, 1200, buildMarkdown);
  assert.equal(fit.adjusted, true);
  assert.ok(fit.result.estTokens <= 1200, `Expected <=1200 tokens, got ${fit.result.estTokens}`);
  assert.equal(fit.budgetMet, true);
  assert.ok(fit.stepsApplied.length > 0);
});

test("v1.0.2 i18n short-chat stats helpers format ID and EN strings cleanly", () => {
  const idDict = getDict("id");
  const enDict = getDict("en");
  assert.ok(idDict.statWithinTierLimit(12, 18).includes("12"));
  assert.ok(idDict.statWithinTierLimit(12, 18).includes("18"));
  assert.ok(enDict.statWithinTierLimit(12, 18).includes("within tier limit"));
  assert.ok(idDict.statOverhead("734").includes("+734"));
  assert.ok(enDict.statOverhead("734").includes("header/status card"));
});

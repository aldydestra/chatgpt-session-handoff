import test from "node:test";
import assert from "node:assert/strict";

import { PRESETS, stripCitations, sanitizeFilename, estimateTokens } from "../src/core/utils.js";
import { parseConversationId, parseManualIds } from "../src/core/api.js";
import { extractActiveMessages } from "../src/core/branch.js";
import { splitSegments, getUnclosedFence, applyCodeFilter } from "../src/core/code-filter.js";
import { applyLongOutputFilter } from "../src/core/output-trim.js";
import { buildMarkdown } from "../src/core/markdown.js";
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
  assert.equal(filtered.trimmedMsgs, 1);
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

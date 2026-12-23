import {
  parseConversationId,
  parseManualIds,
  createHeaders,
  fetchSessionToken,
  fetchConversation,
  fetchAllConversationMeta,
} from "./core/api.js";
import { extractActiveMessages } from "./core/branch.js";
import { buildMarkdown } from "./core/markdown.js";
import { splitMarkdownIntoParts } from "./core/chunker.js";
import { fitOptionsToTokenBudget } from "./core/budget.js";
import { loadSettings, saveSettings, clearSettings } from "./core/settings.js";
import { getDict } from "./core/i18n.js";
import { createRateLimitedFetcher } from "./core/rate-limiter.js";
import { createCheckpointStore } from "./core/checkpoint.js";
import { createBatchZipWriter, buildZipBlob } from "./exporters/batch-zip.js";
import { isFolderStreamSupported, createFolderStreamWriter } from "./exporters/folder-stream.js";
import { sanitizeFilename, formatNumber, downloadFile } from "./core/utils.js";
import { createExporterModal } from "./ui/modal-shadow.js";

function formatShortDate(unixSeconds) {
  if (!unixSeconds) return "";
  try {
    return new Date(unixSeconds * 1000).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export async function runExporter() {
  const modal = createExporterModal();
  const { els } = modal;
  const t = () => getDict(modal.getLang());
  const headers = createHeaders();
  const checkpoint = createCheckpointStore();

  // Muat pengaturan tersimpan (localStorage) atau fallback ke preset Balanced
  let activePresetId = "balanced";
  const savedSettings = loadSettings();
  if (savedSettings) {
    modal.applyPreset("balanced");
    modal.applySettings(savedSettings);
    activePresetId = savedSettings.activePreset ?? null;
  } else {
    modal.applyPreset("balanced");
  }
  modal.syncConditionalUI();
  modal.setBulkStatus(t().bulkIdle);

  function persistCurrentSettings(presetOverride) {
    if (presetOverride !== undefined) activePresetId = presetOverride;
    saveSettings({ ...modal.readOptions(), activePreset: activePresetId });
  }

  els.langBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      modal.applyLang(btn.dataset.lang);
      renderBulkList();
      if (els.controls.style.display === "block" && typeof refreshStatsRef === "function") {
        refreshStatsRef();
      }
    });
  });
  let refreshStatsRef = null;

  // Ambil session token sekali untuk dipakai mode Single & Bulk
  let cachedToken = null;
  async function ensureToken() {
    if (cachedToken) return cachedToken;
    cachedToken = await fetchSessionToken();
    return cachedToken;
  }

  // ── Shared Pause / Cancel Controller untuk mode Bulk ───────────────
  let isPaused = false;
  let isRunning = false;
  let activeAbort = null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function waitIfPaused() {
    while (isPaused && isRunning) {
      await sleep(250);
    }
  }

  const rateFetcher = createRateLimitedFetcher({
    baseDelayMs: 650,
    maxRetries: 6,
    onWaitIfPaused: waitIfPaused,
    onRetry: ({ attempt, maxRetries, waitMs, reason }) => {
      const secs = (waitMs / 1000).toFixed(1);
      modal.setBulkStatus(
        `${reason} — retry ${attempt}/${maxRetries} dalam ${secs} dtk...`,
        "warn"
      );
      els.bulkBar.classList.add("warn");
    },
  });

  // ── TAB 2: SELECTIVE BULK LOGIC ────────────────────────────────────
  let bulkItems = []; // [{ id, title, updateTime, isArchived }]
  const selectedIds = new Set();

  function refreshCpSummary() {
    const sum = checkpoint.getSummary();
    els.cpSummary.textContent = t().cpSummary(sum.exportedCount, sum.failedCount);
  }

  function getFilteredBulkItems() {
    const q = els.bulkSearch.value.trim().toLowerCase();
    if (!q) return bulkItems;
    return bulkItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );
  }

  function renderBulkList() {
    refreshCpSummary();
    const visible = getFilteredBulkItems();
    els.bulkCount.textContent = t().bulkSelectedOf(selectedIds.size, bulkItems.length);

    if (!visible.length) {
      els.bulkList.innerHTML = `<div class="bulk-empty">${
        bulkItems.length ? t().bulkNoMatch : t().bulkEmpty
      }</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const item of visible) {
      const label = document.createElement("label");
      label.className = "bulk-item";

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = selectedIds.has(item.id);
      cb.addEventListener("change", () => {
        if (cb.checked) selectedIds.add(item.id);
        else selectedIds.delete(item.id);
        els.bulkCount.textContent = t().bulkSelectedOf(selectedIds.size, bulkItems.length);
      });

      const titleSpan = document.createElement("span");
      titleSpan.className = "bulk-item-title";
      titleSpan.textContent = item.title;
      titleSpan.title = `${item.title} (${item.id})`;

      label.appendChild(cb);
      label.appendChild(titleSpan);

      if (item.isArchived) {
        const archTag = document.createElement("span");
        archTag.className = "tag-arch";
        archTag.textContent = "Arsip";
        label.appendChild(archTag);
      }

      if (checkpoint.isExported(item.id)) {
        const doneTag = document.createElement("span");
        doneTag.className = "tag-done";
        doneTag.textContent = "✓";
        doneTag.title = "Sudah pernah diekspor (checkpoint)";
        label.appendChild(doneTag);
      }

      const metaSpan = document.createElement("span");
      metaSpan.className = "bulk-item-meta";
      metaSpan.textContent = formatShortDate(item.updateTime) || item.id.slice(0, 8);
      label.appendChild(metaSpan);

      frag.appendChild(label);
    }

    els.bulkList.innerHTML = "";
    els.bulkList.appendChild(frag);
  }

  function mergeBulkItems(incoming, autoSelectNew = true) {
    const existingMap = new Map(bulkItems.map((it) => [it.id, it]));
    let added = 0;
    for (const item of incoming) {
      if (!existingMap.has(item.id)) {
        existingMap.set(item.id, item);
        added++;
        if (autoSelectNew && !checkpoint.isExported(item.id)) {
          selectedIds.add(item.id);
        }
      }
    }
    bulkItems = Array.from(existingMap.values());
    renderBulkList();
    return added;
  }

  async function loadList(isArchived) {
    if (isRunning) return;
    const label = isArchived ? "Archived" : "Active";
    modal.setBulkStatus(`Mengambil daftar percakapan ${label}...`);
    els.loadActiveBtn.disabled = true;
    els.loadArchivedBtn.disabled = true;
    try {
      const token = await ensureToken();
      const loaded = await fetchAllConversationMeta({
        isArchived,
        token,
        headers,
        fetcher: rateFetcher,
        onProgress: ({ loaded: n, total }) => {
          modal.setBulkStatus(`Memuat ${label}... ${n}/${total}`);
        },
      });
      const added = mergeBulkItems(loaded, true);
      modal.setBulkStatus(
        `Berhasil memuat ${loaded.length} percakapan ${label} (+${added} baru).`,
        "ready"
      );
    } catch (e) {
      modal.setBulkStatus(`Gagal memuat daftar ${label} (${e.message}).`, "error");
    } finally {
      els.loadActiveBtn.disabled = false;
      els.loadArchivedBtn.disabled = false;
    }
  }

  els.loadActiveBtn.addEventListener("click", () => loadList(false));
  els.loadArchivedBtn.addEventListener("click", () => loadList(true));

  els.addManualBtn.addEventListener("click", () => {
    const ids = parseManualIds(els.manualIds.value);
    if (!ids.length) {
      modal.setBulkStatus("Tidak ada URL /c/<id> atau ID valid yang ditemukan.", "warn");
      return;
    }
    const items = ids.map((id) => ({
      id,
      title: `Manual (${id.slice(0, 8)})`,
      updateTime: null,
      isArchived: false,
    }));
    const added = mergeBulkItems(items, true);
    els.manualIds.value = "";
    modal.setBulkStatus(`Ditambahkan ${added} ID manual ke daftar.`, "ready");
  });

  els.resetCpBtn.addEventListener("click", () => {
    checkpoint.clear();
    renderBulkList();
    modal.setBulkStatus("Checkpoint resume telah direset.", "ready");
  });

  els.bulkSearch.addEventListener("input", renderBulkList);
  els.bulkTarget.addEventListener("change", () => modal.syncConditionalUI());

  els.selAllBtn.addEventListener("click", () => {
    getFilteredBulkItems().forEach((it) => selectedIds.add(it.id));
    renderBulkList();
  });

  els.selPendingBtn.addEventListener("click", () => {
    selectedIds.clear();
    bulkItems.forEach((it) => {
      if (!checkpoint.isExported(it.id)) selectedIds.add(it.id);
    });
    renderBulkList();
  });

  els.selNoneBtn.addEventListener("click", () => {
    selectedIds.clear();
    renderBulkList();
  });

  els.bulkPauseBtn.addEventListener("click", () => {
    isPaused = !isPaused;
    els.bulkPauseBtn.textContent = isPaused ? "Resume" : "Pause";
    modal.setBulkStatus(isPaused ? "Export dijeda." : "Melanjutkan export...", isPaused ? "warn" : "ready");
  });

  els.bulkCancelBtn.addEventListener("click", () => {
    if (activeAbort) activeAbort.abort();
    isPaused = false;
  });

  els.bulkStartBtn.addEventListener("click", async () => {
    if (isRunning) return;
    const picked = bulkItems.filter((it) => selectedIds.has(it.id));
    if (!picked.length) {
      modal.setBulkStatus("Pilih minimal 1 percakapan untuk diekspor.", "warn");
      return;
    }

    const skipDone = els.bulkSkipDone.checked;
    const queue = checkpoint.getPending(picked, skipDone);
    if (!queue.length) {
      modal.setBulkStatus("Semua percakapan yang dipilih sudah tercatat di checkpoint.", "done");
      return;
    }

    const targetMode = els.bulkTarget.value;
    let writer;
    try {
      if (targetMode === "folder" && isFolderStreamSupported()) {
        const dirHandle = await window.showDirectoryPicker({ mode: "readwrite" });
        writer = await createFolderStreamWriter(dirHandle);
      } else {
        const batchSize = parseInt(els.batchSize.value, 10) || 50;
        writer = createBatchZipWriter({
          batchSize,
          filePrefix: "chatgpt-context-export",
          onBatchSaved: (info) => {
            els.bulkDetail.textContent = `Batch #${info.batchIndex} disimpan: ${info.filename} (${info.convoCount} chat)`;
          },
        });
      }
    } catch (e) {
      modal.setBulkStatus(`Pemilihan folder dibatalkan (${e.message}).`, "warn");
      return;
    }

    isRunning = true;
    isPaused = false;
    activeAbort = new AbortController();
    els.bulkStartBtn.disabled = true;
    els.bulkPauseBtn.style.display = "inline-block";
    els.bulkPauseBtn.textContent = "Pause";
    els.bulkCancelBtn.style.display = "inline-block";
    els.bulkProgressWrap.classList.add("visible");
    els.bulkBar.classList.remove("done", "warn");
    els.bulkBar.style.width = "0%";

    const applyFilter = els.bulkApplyFilter.checked;
    const includeJson = els.bulkIncludeJson.checked;
    const filterOpts = modal.readOptions();

    let succeeded = 0;
    let failed = 0;

    try {
      const token = await ensureToken();

      for (let i = 0; i < queue.length; i++) {
        await waitIfPaused();
        if (activeAbort.signal.aborted) throw new Error("Dibatalkan oleh pengguna");

        const item = queue[i];
        const pct = Math.round(((i + 1) / queue.length) * 100);
        modal.setBulkStatus(`Mengunduh ${i + 1}/${queue.length}: ${item.title}`);
        els.bulkBar.classList.remove("warn");
        els.bulkBar.style.width = `${pct}%`;

        try {
          const convo = await fetchConversation(
            item.id,
            token,
            headers,
            rateFetcher,
            activeAbort.signal
          );
          const realTitle = convo.title || item.title || "Untitled";
          const dateStr = convo.create_time
            ? new Date(convo.create_time * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC"
            : "-";
          const fname = `${sanitizeFilename(realTitle)}_${item.id.slice(0, 8)}`;
          const msgs = extractActiveMessages(convo);
          const { md } = buildMarkdown({ title: realTitle, dateStr }, msgs, filterOpts, applyFilter);

          const files = [{ path: `markdown/${fname}.md`, data: md }];
          if (includeJson) {
            files.push({ path: `json/${fname}.json`, data: JSON.stringify(convo, null, 2) });
          }

          await writer.addConversation(files);
          checkpoint.markExported(item.id);
          succeeded++;
          els.bulkDetail.textContent = `Selesai: ${succeeded} · Gagal: ${failed} · Delay adaptif: ${rateFetcher.getCurrentDelayMs()}ms`;
        } catch (err) {
          if (activeAbort.signal.aborted) throw err;
          failed++;
          checkpoint.markFailed(item.id, item.title, err.message);
          els.bulkDetail.textContent = `Gagal "${item.title}": ${err.message}`;
        }

        if (i < queue.length - 1) {
          await sleep(rateFetcher.getCurrentDelayMs());
        }
      }

      await writer.flush();
      els.bulkBar.classList.add("done");
      els.bulkBar.style.width = "100%";
      modal.setBulkStatus(
        `Selesai! ${succeeded} berhasil${failed ? `, ${failed} gagal` : ""}.`,
        failed ? "warn" : "done"
      );
    } catch (e) {
      await writer.flush().catch(() => {});
      modal.setBulkStatus(`Export berhenti: ${e.message} (progress tersimpan di checkpoint).`, "warn");
    } finally {
      isRunning = false;
      isPaused = false;
      activeAbort = null;
      els.bulkStartBtn.disabled = false;
      els.bulkPauseBtn.style.display = "none";
      els.bulkCancelBtn.style.display = "none";
      renderBulkList();
    }
  });

  renderBulkList();

  // ── TAB 1: SINGLE ACTIVE CHAT LOGIC ────────────────────────────────
  const cid = parseConversationId(location.pathname);
  if (!cid) {
    modal.setStatus(
      "URL bukan halaman percakapan (/c/<id>). Gunakan tab Selective Bulk untuk memilih banyak chat sekaligus.",
      "warn"
    );
    modal.switchTab("bulk");
    return;
  }

  modal.setStatus("Mengambil session token...");
  let token;
  try {
    token = await ensureToken();
  } catch (e) {
    modal.setStatus(`Gagal mengambil session token (${e.message}). Pastikan kamu sudah login.`, "error");
    return;
  }

  modal.setStatus(`Mengunduh percakapan ${cid.slice(0, 8)}...`);
  let convo;
  try {
    convo = await fetchConversation(cid, token, headers, rateFetcher);
  } catch (e) {
    modal.setStatus(`Gagal mengambil isi chat (${e.message}).`, "error");
    return;
  }

  const title = convo.title || "Untitled";
  const dateStr = convo.create_time
    ? new Date(convo.create_time * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC"
    : "-";
  const allMessages = extractActiveMessages(convo);
  const meta = { title, dateStr };
  const fname = `${sanitizeFilename(title)}_${cid.slice(0, 8)}`;

  let activePartIndex = 0;
  let lastSplitResult = null;

  function computeSingleExport(opts) {
    const budgetNum = parseInt(opts.tokenBudget, 10) || 0;
    const budgetFit = budgetNum > 0
      ? fitOptionsToTokenBudget(meta, allMessages, opts, budgetNum, buildMarkdown)
      : { result: buildMarkdown(meta, allMessages, opts, true), adjusted: false, budgetMet: true };
    const filtered = budgetFit.result;
    const split = opts.splitEnabled
      ? splitMarkdownIntoParts(filtered.md, {
          maxChars: opts.splitMaxChars,
          title,
          lang: modal.getLang(),
          pinStatus: opts.splitPinStatus,
          statusCard: filtered.statusCardMd,
          baseName: fname,
        })
      : {
          isSplit: false,
          totalParts: 1,
          totalChars: filtered.md.length,
          parts: [
            {
              index: 1,
              total: 1,
              content: filtered.md,
              chars: filtered.md.length,
              tokens: filtered.estTokens,
              filename: `${fname}.md`,
            },
          ],
        };
    lastSplitResult = split;
    if (activePartIndex >= split.parts.length) activePartIndex = 0;
    return { filtered, split, budgetNum, budgetFit };
  }

  function renderPartTabs(split) {
    if (!split || !split.isSplit) {
      els.partTabs.classList.remove("visible");
      els.partTabs.innerHTML = "";
      return;
    }
    const isEn = modal.getLang() === "en";
    els.partTabs.innerHTML = "";
    split.parts.forEach((part, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "part-tab-btn" + (idx === activePartIndex ? " active" : "");
      btn.textContent = isEn ? `Part ${part.index}/${part.total}` : `Bagian ${part.index}/${part.total}`;
      btn.title = `${formatNumber(part.chars)} chars · ~${formatNumber(part.tokens)} tok`;
      btn.addEventListener("click", () => {
        activePartIndex = idx;
        renderPartTabs(split);
        els.preview.value = part.content;
      });
      els.partTabs.appendChild(btn);
    });
    els.partTabs.classList.add("visible");
  }

  function refreshStats() {
    modal.syncConditionalUI();
    const opts = modal.readOptions();
    const raw = buildMarkdown(meta, allMessages, opts, false);
    const { filtered, split, budgetNum, budgetFit } = computeSingleExport(opts);

    let line1 = t().statLine(
      filtered.count,
      filtered.total,
      formatNumber(filtered.md.length),
      formatNumber(filtered.estTokens)
    );

    if (filtered.md.length < raw.md.length && raw.md.length > 0) {
      const pctSaved = Math.round(((raw.md.length - filtered.md.length) / raw.md.length) * 100);
      line1 += t().statSaved(pctSaved, formatNumber(raw.estTokens));
    } else if (filtered.md.length > raw.md.length && (opts.handoff || filtered.pinnedStatusActive)) {
      const diffChars = filtered.md.length - raw.md.length;
      line1 += t().statOverhead(formatNumber(diffChars));
    }
    if (split.isSplit) {
      line1 += t().statSplitParts(split.totalParts);
    }

    const isEn = modal.getLang() === "en";
    const tags = [];
    if (filtered.genUiRemovedChars) tags.push(isEn ? `GenUI -${formatNumber(filtered.genUiRemovedChars)} chars` : `GenUI -${formatNumber(filtered.genUiRemovedChars)} kar`);
    if (filtered.skippedNarration) tags.push(isEn ? `${filtered.skippedNarration} narration skipped` : `${filtered.skippedNarration} narasi dilewati`);
    if (filtered.pinnedStatusActive) tags.push("status card");
    if (filtered.earlyDigestCount) tags.push(isEn ? `${filtered.earlyDigestCount} digest + ${filtered.recentFullCount} full` : `${filtered.earlyDigestCount} ringkas + ${filtered.recentFullCount} utuh`);
    else if (budgetFit.fittedOptions ? budgetFit.fittedOptions.digestEarlier : opts.digestEarlier) {
      const effLimit = parseInt((budgetFit.fittedOptions || opts).recentFullTurns, 10) || 0;
      if (effLimit > 0 && filtered.count <= effLimit) {
        tags.push(t().statWithinTierLimit(filtered.count, effLimit));
      }
    }
    if (budgetNum > 0) tags.push(t().budgetTag(formatNumber(budgetNum), budgetFit.budgetMet));
    if (filtered.supersededCode) tags.push(isEn ? `${filtered.supersededCode} superseded` : `${filtered.supersededCode} kode lama diringkas`);
    if (filtered.removedCode) tags.push(isEn ? `${filtered.removedCode} code stripped` : `${filtered.removedCode} kode dihapus`);
    if (filtered.truncatedCode) tags.push(isEn ? `${filtered.truncatedCode} code truncated` : `${filtered.truncatedCode} kode dipangkas`);
    if (filtered.trimmedMsgs) tags.push(isEn ? `${filtered.trimmedMsgs} msgs trimmed` : `${filtered.trimmedMsgs} pesan dipotong`);
    if (filtered.redactedCount) tags.push(isEn ? `${filtered.redactedCount} redacted` : `${filtered.redactedCount} disensor`);

    els.stats.textContent = tags.length ? `${line1}
Filter: ${tags.join(" · ")}` : line1;

    els.dlMdBtn.textContent = split.isSplit
      ? t().btnDownloadZipParts(split.totalParts)
      : t().btnDownloadMd;

    if (els.previewWrap.classList.contains("visible")) {
      renderPartTabs(split);
      els.preview.value = split.parts[activePartIndex]?.content || filtered.md;
    }
  }

  refreshStatsRef = refreshStats;
  modal.setStatus(title, "ready");
  els.controls.style.display = "block";
  refreshStats();

  els.presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      modal.applyPreset(btn.dataset.preset);
      persistCurrentSettings(btn.dataset.preset);
      refreshStats();
    });
  });

  [
    els.handoff,
    els.tokenBudget,
    els.handoffTemplate,
    els.redact,
    els.customRedact,
    els.pinnedStatus,
    els.digestEarlier,
    els.recentFull,
    els.digestChars,
    els.roleMode,
    els.stripGenUi,
    els.collapseSandbox,
    els.mergeAssistant,
    els.skipNarration,
    els.protectLast,
    els.lastN,
    els.dedupeCode,
    els.codeMode,
    els.codeRecent,
    els.codeLines,
    els.trimEnabled,
    els.trimChars,
    els.trimMode,
    els.trimAssistantOnly,
    els.splitEnabled,
    els.splitMaxChars,
    els.splitPinStatus,
  ].forEach((el) => {
    const isMetaOnly =
      el === els.tokenBudget ||
      el === els.handoffTemplate ||
      el === els.customRedact ||
      el === els.splitEnabled ||
      el === els.splitMaxChars ||
      el === els.splitPinStatus ||
      el === els.redact;
    const onManualChange = () => {
      if (!isMetaOnly) {
        modal.setActivePreset(null);
        persistCurrentSettings(null);
      } else {
        persistCurrentSettings(activePresetId);
      }
      refreshStats();
    };
    el.addEventListener("change", onManualChange);
    el.addEventListener("input", onManualChange);
  });

  els.resetSettingsBtn.addEventListener("click", () => {
    clearSettings();
    activePresetId = "balanced";
    modal.applyPreset("balanced");
    els.redact.checked = false;
    els.customRedact.value = "";
    els.tokenBudget.value = "0";
    els.dedupeCode.checked = false;
    els.handoffTemplate.value = "general";
    els.splitEnabled.checked = false;
    els.splitMaxChars.value = "60000";
    els.splitPinStatus.checked = true;
    activePartIndex = 0;
    refreshStats();
    const prev = els.resetSettingsBtn.textContent;
    els.resetSettingsBtn.textContent = t().settingsResetDone;
    setTimeout(() => {
      els.resetSettingsBtn.textContent = prev || t().btnResetSettings;
    }, 1500);
  });

  els.previewBtn.addEventListener("click", () => {
    const isHidden = !els.previewWrap.classList.contains("visible");
    els.previewWrap.classList.toggle("visible", isHidden);
    els.previewBtn.textContent = isHidden ? t().btnClosePreview : t().btnPreview;
    if (isHidden) {
      const { filtered, split } = computeSingleExport(modal.readOptions());
      renderPartTabs(split);
      els.preview.value = split.parts[activePartIndex]?.content || filtered.md;
    }
  });

  els.copyBtn.addEventListener("click", async () => {
    const { filtered, split } = computeSingleExport(modal.readOptions());
    const textToCopy =
      split.isSplit && els.previewWrap.classList.contains("visible")
        ? split.parts[activePartIndex]?.content || filtered.md
        : filtered.md;
    try {
      await navigator.clipboard.writeText(textToCopy);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = textToCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    els.copyBtn.textContent = t().btnCopied;
    els.copyBtn.classList.add("copied");
    setTimeout(() => {
      els.copyBtn.textContent = t().btnCopy;
      els.copyBtn.classList.remove("copied");
    }, 1500);
  });

  els.dlMdBtn.addEventListener("click", () => {
    const { filtered, split } = computeSingleExport(modal.readOptions());
    if (split.isSplit) {
      const entries = split.parts.map((part) => ({
        path: part.filename,
        data: part.content,
      }));
      const zipBlob = buildZipBlob(entries);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fname}_${split.totalParts}-parts.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } else {
      downloadFile(filtered.md, `${fname}.md`, "text/markdown;charset=utf-8");
    }
  });

  els.dlJsonBtn.addEventListener("click", () => {
    downloadFile(JSON.stringify(convo, null, 2), `${fname}.json`, "application/json;charset=utf-8");
  });
}

import { PRESETS } from "../core/utils.js";
import { getDict, getSavedLang, saveLang, normalizeLang } from "../core/i18n.js";
import { isFolderStreamSupported } from "../exporters/folder-stream.js";
import { MODAL_CSS } from "./styles.js";

export function createExporterModal() {
  document.getElementById("cge-single-overlay")?.remove();

  const host = document.createElement("div");
  host.id = "cge-single-overlay";
  const shadow = host.attachShadow({ mode: "open" });

  let currentLang = getSavedLang();

  const presetButtonsHtml = Object.values(PRESETS)
    .map(
      (p) =>
        `<button type="button" class="preset-btn" data-preset="${p.id}" title="${p.description}">${p.label}</button>`
    )
    .join("");

  const folderOk = isFolderStreamSupported();

  shadow.innerHTML = `
    <style>${MODAL_CSS}</style>
    <div class="backdrop" id="cge-backdrop">
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="cge-title">
        <div class="header">
          <div class="title-wrap">
            <h2 id="cge-title">ChatGPT Session Handoff</h2>
            <span class="badge">v1.0.0 · Shadow DOM</span>
          </div>
          <div class="header-actions">
            <div class="lang-toggle" role="group" aria-label="Language">
              <button type="button" class="lang-btn" data-lang="id">ID</button>
              <button type="button" class="lang-btn" data-lang="en">EN</button>
            </div>
            <button type="button" class="close-btn" id="cge-close" aria-label="Close">&times;</button>
          </div>
        </div>

        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn active" data-tab="single" data-i18n="tabSingle" role="tab"></button>
          <button type="button" class="tab-btn" data-tab="bulk" data-i18n="tabBulk" role="tab"></button>
        </div>

        <!-- TAB 1: SINGLE ACTIVE CHAT -->
        <div class="tab-panel active" id="cge-panel-single">
          <p class="status" id="cge-status"></p>

          <div class="controls" id="cge-controls">
            <div class="stats" id="cge-stats"></div>

            <!-- SIMPLE MODE (DEFAULT) -->
            <div class="presets" id="cge-presets">
              ${presetButtonsHtml}
            </div>
            <div class="sub-row visible" id="cge-budget-wrap" style="margin-bottom:8px">
              <span data-i18n="labelTokenBudget"></span>
              <select id="cge-token-budget" style="width:auto;min-width:170px">
                <option value="0" data-i18n="budgetOff"></option>
                <option value="4000">≤ 4K tok</option>
                <option value="8000">≤ 8K tok</option>
                <option value="16000">≤ 16K tok</option>
                <option value="32000">≤ 32K tok</option>
                <option value="64000">≤ 64K tok</option>
                <option value="100000">≤ 100K tok</option>
              </select>
            </div>

            <div class="general-opts">
              <label class="check-label">
                <input type="checkbox" id="cge-handoff" checked />
                <span data-i18n="labelHandoff"></span>
              </label>
              <div class="sub-row visible" id="cge-handoff-template-wrap">
                <span data-i18n="labelHandoffTemplate"></span>
                <select id="cge-handoff-template" style="width:auto;min-width:190px">
                  <option value="general" data-i18n="tplGeneral"></option>
                  <option value="continue_coding" data-i18n="tplContinueCoding"></option>
                  <option value="debug_audit" data-i18n="tplDebugAudit"></option>
                  <option value="write_docs" data-i18n="tplWriteDocs"></option>
                  <option value="exec_summary" data-i18n="tplExecSummary"></option>
                </select>
              </div>
              <label class="check-label">
                <input type="checkbox" id="cge-redact" />
                <span data-i18n="labelRedact"></span>
              </label>
            </div>

            <!-- ADVANCED MODE (EXPANDABLE) -->
            <details class="advanced-panel" id="cge-advanced-panel">
              <summary class="advanced-summary" data-i18n="advancedSummary"></summary>
              <div class="advanced-body">
                <div class="card-section">
                  <div class="section-label" data-i18n="sectionTwoZone"></div>
                  <div class="general-opts" style="margin-bottom:0">
                    <label class="check-label">
                      <input type="checkbox" id="cge-pinned-status" checked />
                      <span data-i18n="labelPinnedStatus"></span>
                    </label>
                    <label class="check-label">
                      <input type="checkbox" id="cge-digest-earlier" checked />
                      <span data-i18n="labelDigestEarlier"></span>
                    </label>
                    <div class="sub-row visible" id="cge-twozone-wrap">
                      <span data-i18n="labelRecentFullTurns"></span>
                      <input type="number" id="cge-recent-full" min="1" value="8" />
                    </div>
                    <div class="sub-row visible" id="cge-digest-chars-wrap">
                      <span data-i18n="labelDigestMaxChars"></span>
                      <input type="number" id="cge-digest-chars" min="60" max="600" step="20" value="220" />
                    </div>
                  </div>
                </div>

                <div class="card-section">
                  <div class="section-label" data-i18n="sectionOptimize"></div>
                  <div class="general-opts" style="margin-bottom:0">
                    <label class="row">
                      <span data-i18n="labelRoleMode"></span>
                      <select id="cge-role-mode" style="width:auto;min-width:215px">
                        <option value="both" data-i18n="roleBoth"></option>
                        <option value="assistant_only" data-i18n="roleAssistantOnly"></option>
                      </select>
                    </label>
                    <label class="check-label">
                      <input type="checkbox" id="cge-strip-genui" checked />
                      <span data-i18n="labelStripGenUi"></span>
                    </label>
                    <label class="check-label">
                      <input type="checkbox" id="cge-collapse-sandbox" />
                      <span data-i18n="labelCollapseSandbox"></span>
                    </label>
                    <label class="check-label">
                      <input type="checkbox" id="cge-merge-assistant" checked />
                      <span data-i18n="labelMergeAssistant"></span>
                    </label>
                    <label class="check-label">
                      <input type="checkbox" id="cge-skip-narration" checked />
                      <span data-i18n="labelSkipNarration"></span>
                    </label>
                    <label class="row">
                      <span data-i18n="labelProtectLast"></span>
                      <input type="number" id="cge-protect-last" min="0" value="2" />
                    </label>
                    <label class="row">
                      <span data-i18n="labelLastN"></span>
                      <input type="number" id="cge-last" min="1" placeholder="Semua" />
                    </label>
                  </div>
                </div>

                <div class="card-section">
                  <div class="section-label" data-i18n="sectionCode"></div>
                  <select id="cge-code-mode">
                    <option value="keep" data-i18n="codeKeep"></option>
                    <option value="recent" data-i18n="codeRecent"></option>
                    <option value="truncate" data-i18n="codeTruncate"></option>
                    <option value="strip" data-i18n="codeStrip"></option>
                  </select>
                  <div class="sub-row" id="cge-code-recent-wrap">
                    <span data-i18n="labelCodeRecent"></span>
                    <input type="number" id="cge-code-recent" min="0" value="2" />
                  </div>
                  <label class="check-label" style="margin-top:8px">
                    <input type="checkbox" id="cge-dedupe-code" />
                    <span data-i18n="labelDedupeCode"></span>
                  </label>
                  <div class="sub-row" id="cge-code-lines-wrap">
                    <span data-i18n="labelCodeLines"></span>
                    <input type="number" id="cge-code-lines" min="2" value="20" />
                  </div>
                </div>

                <div class="card-section">
                  <label class="check-label section-title">
                    <input type="checkbox" id="cge-trim-enabled" />
                    <span data-i18n="sectionTrim"></span>
                  </label>
                  <div class="trim-options" id="cge-trim-options">
                    <label class="row">
                      <span data-i18n="labelTrimChars"></span>
                      <input type="number" id="cge-trim-chars" min="100" step="100" value="2500" />
                    </label>
                    <label class="row">
                      <span data-i18n="labelTrimMode"></span>
                      <select id="cge-trim-mode" style="width:auto;min-width:210px">
                        <option value="head_tail" data-i18n="trimHeadTail"></option>
                        <option value="head" data-i18n="trimHead"></option>
                        <option value="drop" data-i18n="trimDrop"></option>
                      </select>
                    </label>
                    <label class="check-label">
                      <input type="checkbox" id="cge-trim-assistant-only" checked />
                      <span data-i18n="labelTrimAssistantOnly"></span>
                    </label>
                  </div>
                </div>

                <div class="card-section">
                  <label class="check-label section-title">
                    <input type="checkbox" id="cge-split-enabled" />
                    <span data-i18n="sectionSplit"></span>
                  </label>
                  <div class="split-options" id="cge-split-options">
                    <label class="row">
                      <span data-i18n="labelSplitMaxChars"></span>
                      <input type="number" id="cge-split-max-chars" min="5000" step="5000" value="60000" />
                    </label>
                    <label class="check-label">
                      <input type="checkbox" id="cge-split-pin-status" checked />
                      <span data-i18n="labelSplitPinStatus"></span>
                    </label>
                  </div>
                </div>

                <div class="card-section">
                  <div class="section-label" data-i18n="labelCustomRedact"></div>
                  <textarea class="manual-ta" id="cge-custom-redact" style="height:48px;margin-top:0"></textarea>
                </div>
                <div class="adv-footer-row">
                  <button type="button" class="btn btn-ghost btn-xs" id="cge-reset-settings" data-i18n="btnResetSettings"></button>
                </div>
              </div>
            </details>

            <div class="actions">
              <button type="button" class="btn btn-copy" id="cge-copy" data-i18n="btnCopy"></button>
              <button type="button" class="btn btn-md" id="cge-dl-md" data-i18n="btnDownloadMd"></button>
              <button type="button" class="btn btn-secondary" id="cge-preview-btn" data-i18n="btnPreview"></button>
              <button type="button" class="btn btn-ghost" id="cge-dl-json" title="Download raw JSON">.json</button>
            </div>

            <div class="preview-wrap" id="cge-preview-wrap">
              <div class="part-tabs" id="cge-part-tabs"></div>
              <textarea class="preview-ta" id="cge-preview" readonly></textarea>
            </div>
          </div>
        </div>

        <!-- TAB 2: SELECTIVE BULK -->
        <div class="tab-panel" id="cge-panel-bulk">
          <p class="status" id="cge-bulk-status"></p>

          <div class="card-section">
            <div class="section-label" data-i18n="bulkSection1"></div>
            <div class="bulk-toolbar">
              <button type="button" class="btn btn-secondary btn-sm" id="cge-load-active" data-i18n="btnLoadActive"></button>
              <button type="button" class="btn btn-secondary btn-sm" id="cge-load-archived" data-i18n="btnLoadArchived"></button>
              <button type="button" class="btn btn-ghost btn-sm" id="cge-reset-cp" data-i18n="btnResetCp"></button>
            </div>
            <div class="hint-note" data-i18n="lockedHint"></div>
            <textarea class="manual-ta" id="cge-manual-ids"></textarea>
            <div style="margin-top:6px">
              <button type="button" class="btn btn-secondary btn-sm" id="cge-add-manual" data-i18n="btnAddManual"></button>
            </div>
          </div>

          <div class="card-section">
            <div class="section-label" data-i18n="bulkSection2"></div>
            <div class="bulk-toolbar">
              <input type="text" id="cge-bulk-search" style="flex:1;min-width:140px" />
              <button type="button" class="btn btn-secondary btn-sm" id="cge-sel-all" data-i18n="btnSelAll"></button>
              <button type="button" class="btn btn-secondary btn-sm" id="cge-sel-pending" data-i18n="btnSelPending"></button>
              <button type="button" class="btn btn-ghost btn-sm" id="cge-sel-none" data-i18n="btnSelNone"></button>
            </div>
            <div class="bulk-meta-row">
              <span id="cge-bulk-count"></span>
              <span id="cge-cp-summary"></span>
            </div>
            <div class="bulk-list" id="cge-bulk-list"></div>
          </div>

          <div class="card-section">
            <div class="section-label" data-i18n="bulkSection3"></div>
            <div class="general-opts" style="margin-bottom:6px">
              <label class="row">
                <span data-i18n="labelTarget"></span>
                <select id="cge-bulk-target" style="width:auto;min-width:250px">
                  <option value="folder" ${folderOk ? "" : "disabled"} data-i18n="${
    folderOk ? "targetFolderSupported" : "targetFolderUnsupported"
  }"></option>
                  <option value="zip" ${folderOk ? "" : "selected"} data-i18n="targetZip"></option>
                </select>
              </label>
              <div class="sub-row ${folderOk ? "" : "visible"}" id="cge-batch-size-wrap">
                <span data-i18n="labelBatchSize"></span>
                <input type="number" id="cge-batch-size" min="1" max="500" value="50" />
              </div>
              <label class="check-label">
                <input type="checkbox" id="cge-bulk-apply-filter" checked />
                <span data-i18n="labelBulkFilter"></span>
              </label>
              <label class="check-label">
                <input type="checkbox" id="cge-bulk-include-json" checked />
                <span data-i18n="labelBulkJson"></span>
              </label>
              <label class="check-label">
                <input type="checkbox" id="cge-bulk-skip-done" checked />
                <span data-i18n="labelBulkSkipDone"></span>
              </label>
            </div>
          </div>

          <div class="actions">
            <button type="button" class="btn btn-md" id="cge-bulk-start" data-i18n="btnBulkStart"></button>
            <button type="button" class="btn btn-warn" id="cge-bulk-pause" style="display:none" data-i18n="btnPause"></button>
            <button type="button" class="btn btn-danger" id="cge-bulk-cancel" style="display:none" data-i18n="btnCancel"></button>
          </div>

          <div class="progress-wrap" id="cge-bulk-progress-wrap">
            <div class="progress-track">
              <div class="progress-bar" id="cge-bulk-bar"></div>
            </div>
            <div class="hint-note" id="cge-bulk-detail"></div>
          </div>
        </div>

        <div class="footer-note">
          <span data-i18n="footerHeuristic"></span>
          <span>Based on @ocombe</span>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(host);

  const $ = (sel) => shadow.querySelector(sel);
  const els = {
    host,
    shadow,
    backdrop: $("#cge-backdrop"),
    closeBtn: $("#cge-close"),
    langBtns: Array.from(shadow.querySelectorAll(".lang-btn")),
    tabBtns: Array.from(shadow.querySelectorAll(".tab-btn")),
    panelSingle: $("#cge-panel-single"),
    panelBulk: $("#cge-panel-bulk"),
    status: $("#cge-status"),
    controls: $("#cge-controls"),
    stats: $("#cge-stats"),
    presetBtns: Array.from(shadow.querySelectorAll(".preset-btn")),
    tokenBudget: $("#cge-token-budget"),
    handoff: $("#cge-handoff"),
    handoffTemplateWrap: $("#cge-handoff-template-wrap"),
    handoffTemplate: $("#cge-handoff-template"),
    redact: $("#cge-redact"),
    customRedact: $("#cge-custom-redact"),
    splitEnabled: $("#cge-split-enabled"),
    splitOptions: $("#cge-split-options"),
    splitMaxChars: $("#cge-split-max-chars"),
    splitPinStatus: $("#cge-split-pin-status"),
    resetSettingsBtn: $("#cge-reset-settings"),
    partTabs: $("#cge-part-tabs"),
    pinnedStatus: $("#cge-pinned-status"),
    digestEarlier: $("#cge-digest-earlier"),
    twoZoneWrap: $("#cge-twozone-wrap"),
    digestCharsWrap: $("#cge-digest-chars-wrap"),
    recentFull: $("#cge-recent-full"),
    digestChars: $("#cge-digest-chars"),
    roleMode: $("#cge-role-mode"),
    stripGenUi: $("#cge-strip-genui"),
    collapseSandbox: $("#cge-collapse-sandbox"),
    mergeAssistant: $("#cge-merge-assistant"),
    skipNarration: $("#cge-skip-narration"),
    protectLast: $("#cge-protect-last"),
    lastN: $("#cge-last"),
    codeMode: $("#cge-code-mode"),
    dedupeCode: $("#cge-dedupe-code"),
    codeRecentWrap: $("#cge-code-recent-wrap"),
    codeRecent: $("#cge-code-recent"),
    codeLinesWrap: $("#cge-code-lines-wrap"),
    codeLines: $("#cge-code-lines"),
    trimEnabled: $("#cge-trim-enabled"),
    trimOptions: $("#cge-trim-options"),
    trimChars: $("#cge-trim-chars"),
    trimMode: $("#cge-trim-mode"),
    trimAssistantOnly: $("#cge-trim-assistant-only"),
    copyBtn: $("#cge-copy"),
    dlMdBtn: $("#cge-dl-md"),
    previewBtn: $("#cge-preview-btn"),
    dlJsonBtn: $("#cge-dl-json"),
    previewWrap: $("#cge-preview-wrap"),
    preview: $("#cge-preview"),
    bulkStatus: $("#cge-bulk-status"),
    loadActiveBtn: $("#cge-load-active"),
    loadArchivedBtn: $("#cge-load-archived"),
    resetCpBtn: $("#cge-reset-cp"),
    manualIds: $("#cge-manual-ids"),
    addManualBtn: $("#cge-add-manual"),
    bulkSearch: $("#cge-bulk-search"),
    selAllBtn: $("#cge-sel-all"),
    selPendingBtn: $("#cge-sel-pending"),
    selNoneBtn: $("#cge-sel-none"),
    bulkCount: $("#cge-bulk-count"),
    cpSummary: $("#cge-cp-summary"),
    bulkList: $("#cge-bulk-list"),
    bulkTarget: $("#cge-bulk-target"),
    batchSizeWrap: $("#cge-batch-size-wrap"),
    batchSize: $("#cge-batch-size"),
    bulkApplyFilter: $("#cge-bulk-apply-filter"),
    bulkIncludeJson: $("#cge-bulk-include-json"),
    bulkSkipDone: $("#cge-bulk-skip-done"),
    bulkStartBtn: $("#cge-bulk-start"),
    bulkPauseBtn: $("#cge-bulk-pause"),
    bulkCancelBtn: $("#cge-bulk-cancel"),
    bulkProgressWrap: $("#cge-bulk-progress-wrap"),
    bulkBar: $("#cge-bulk-bar"),
    bulkDetail: $("#cge-bulk-detail"),
  };

  function applyLang(lang) {
    currentLang = normalizeLang(lang);
    saveLang(currentLang);
    const dict = getDict(currentLang);

    els.langBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === currentLang);
    });

    shadow.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (typeof dict[key] === "string") {
        node.textContent = dict[key];
      }
    });

    els.lastN.placeholder = dict.placeholderAll;
    els.manualIds.placeholder = dict.manualPlaceholder;
    els.bulkSearch.placeholder = dict.searchPlaceholder;
    els.customRedact.placeholder = dict.customRedactPlaceholder;
    els.previewBtn.textContent = els.previewWrap.classList.contains("visible")
      ? dict.btnClosePreview
      : dict.btnPreview;
  }

  applyLang(currentLang);

  const close = () => host.remove();
  els.closeBtn.addEventListener("click", close);
  els.backdrop.addEventListener("click", (e) => {
    if (e.target === els.backdrop) close();
  });

  function switchTab(tabName) {
    els.tabBtns.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabName));
    els.panelSingle.classList.toggle("active", tabName === "single");
    els.panelBulk.classList.toggle("active", tabName === "bulk");
  }

  els.tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  function readOptions() {
    return {
      lang: currentLang,
      handoff: els.handoff.checked,
      handoffTemplate: els.handoffTemplate.value,
      splitEnabled: els.splitEnabled.checked,
      splitMaxChars: els.splitMaxChars.value,
      splitPinStatus: els.splitPinStatus.checked,
      redactEnabled: els.redact.checked,
      customRedactTerms: els.customRedact.value,
      pinnedStatus: els.pinnedStatus.checked,
      digestEarlier: els.digestEarlier.checked,
      recentFullTurns: els.recentFull.value,
      digestMaxChars: els.digestChars.value,
      roleMode: els.roleMode.value,
      stripGenUi: els.stripGenUi.checked,
      collapseSandbox: els.collapseSandbox.checked,
      mergeAssistant: els.mergeAssistant.checked,
      skipNarration: els.skipNarration.checked,
      protectLastAssistant: els.protectLast.value,
      lastN: els.lastN.value,
      tokenBudget: els.tokenBudget.value,
      dedupeSupersededCode: els.dedupeCode.checked,
      codeMode: els.codeMode.value,
      codeRecent: els.codeRecent.value,
      codeLines: els.codeLines.value,
      trimEnabled: els.trimEnabled.checked,
      trimChars: els.trimChars.value,
      trimMode: els.trimMode.value,
      trimAssistantOnly: els.trimAssistantOnly.checked,
    };
  }

  function applyPreset(presetId) {
    const preset = PRESETS[presetId];
    if (!preset) return;
    els.handoff.checked = preset.handoff;
    els.roleMode.value = preset.roleMode;
    els.stripGenUi.checked = preset.stripGenUi;
    els.collapseSandbox.checked = preset.collapseSandbox;
    els.mergeAssistant.checked = preset.mergeAssistant;
    els.skipNarration.checked = preset.skipNarration;
    els.pinnedStatus.checked = Boolean(preset.pinnedStatus);
    els.digestEarlier.checked = preset.digestEarlier;
    els.recentFull.value = String(preset.recentFullTurns || 8);
    els.digestChars.value = String(preset.digestMaxChars || 220);
    els.protectLast.value = String(preset.protectLastAssistant ?? 2);
    els.lastN.value = preset.lastN;
    els.codeMode.value = preset.codeMode;
    els.codeRecent.value = String(preset.codeRecent);
    els.codeLines.value = String(preset.codeLines);
    els.trimEnabled.checked = preset.trimEnabled;
    els.trimChars.value = String(preset.trimChars);
    els.trimMode.value = preset.trimMode;
    els.trimAssistantOnly.checked = preset.trimAssistantOnly;
    setActivePreset(presetId);
  }

  function setActivePreset(presetId) {
    els.presetBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === presetId);
    });
  }

  function applySettings(saved) {
    if (!saved || typeof saved !== "object") return false;
    if (saved.activePreset && PRESETS[saved.activePreset]) {
      applyPreset(saved.activePreset);
    }
    if (typeof saved.handoff === "boolean") els.handoff.checked = saved.handoff;
    if (typeof saved.handoffTemplate === "string") els.handoffTemplate.value = saved.handoffTemplate;
    if (typeof saved.redactEnabled === "boolean") els.redact.checked = saved.redactEnabled;
    if (typeof saved.customRedactTerms === "string") els.customRedact.value = saved.customRedactTerms;
    if (typeof saved.pinnedStatus === "boolean") els.pinnedStatus.checked = saved.pinnedStatus;
    if (typeof saved.digestEarlier === "boolean") els.digestEarlier.checked = saved.digestEarlier;
    if (saved.recentFullTurns !== undefined && saved.recentFullTurns !== "") els.recentFull.value = String(saved.recentFullTurns);
    if (saved.digestMaxChars !== undefined && saved.digestMaxChars !== "") els.digestChars.value = String(saved.digestMaxChars);
    if (typeof saved.roleMode === "string") els.roleMode.value = saved.roleMode;
    if (typeof saved.stripGenUi === "boolean") els.stripGenUi.checked = saved.stripGenUi;
    if (typeof saved.collapseSandbox === "boolean") els.collapseSandbox.checked = saved.collapseSandbox;
    if (typeof saved.mergeAssistant === "boolean") els.mergeAssistant.checked = saved.mergeAssistant;
    if (typeof saved.skipNarration === "boolean") els.skipNarration.checked = saved.skipNarration;
    if (saved.protectLastAssistant !== undefined && saved.protectLastAssistant !== "") els.protectLast.value = String(saved.protectLastAssistant);
    if (typeof saved.lastN === "string") els.lastN.value = saved.lastN;
    if (saved.tokenBudget !== undefined && saved.tokenBudget !== "") els.tokenBudget.value = String(saved.tokenBudget);
    if (typeof saved.dedupeSupersededCode === "boolean") els.dedupeCode.checked = saved.dedupeSupersededCode;
    if (typeof saved.codeMode === "string") els.codeMode.value = saved.codeMode;
    if (saved.codeRecent !== undefined && saved.codeRecent !== "") els.codeRecent.value = String(saved.codeRecent);
    if (saved.codeLines !== undefined && saved.codeLines !== "") els.codeLines.value = String(saved.codeLines);
    if (typeof saved.trimEnabled === "boolean") els.trimEnabled.checked = saved.trimEnabled;
    if (saved.trimChars !== undefined && saved.trimChars !== "") els.trimChars.value = String(saved.trimChars);
    if (typeof saved.trimMode === "string") els.trimMode.value = saved.trimMode;
    if (typeof saved.trimAssistantOnly === "boolean") els.trimAssistantOnly.checked = saved.trimAssistantOnly;
    if (typeof saved.splitEnabled === "boolean") els.splitEnabled.checked = saved.splitEnabled;
    if (saved.splitMaxChars !== undefined && saved.splitMaxChars !== "") els.splitMaxChars.value = String(saved.splitMaxChars);
    if (typeof saved.splitPinStatus === "boolean") els.splitPinStatus.checked = saved.splitPinStatus;
    setActivePreset(saved.activePreset && PRESETS[saved.activePreset] ? saved.activePreset : null);
    return true;
  }

  function syncConditionalUI() {
    const cm = els.codeMode.value;
    els.codeRecentWrap.classList.toggle("visible", cm === "recent");
    els.codeLinesWrap.classList.toggle("visible", cm === "truncate");
    els.trimOptions.classList.toggle("visible", els.trimEnabled.checked);
    els.twoZoneWrap.classList.toggle("visible", els.digestEarlier.checked);
    els.digestCharsWrap.classList.toggle("visible", els.digestEarlier.checked);
    els.batchSizeWrap.classList.toggle("visible", els.bulkTarget.value === "zip");
    els.handoffTemplateWrap.classList.toggle("visible", els.handoff.checked);
    els.splitOptions.classList.toggle("visible", els.splitEnabled.checked);
  }

  function setStatus(text, kind = "default") {
    els.status.textContent = text;
    els.status.className = "status" + (kind ? ` ${kind}` : "");
  }

  function setBulkStatus(text, kind = "default") {
    els.bulkStatus.textContent = text;
    els.bulkStatus.className = "status" + (kind ? ` ${kind}` : "");
  }

  return {
    els,
    close,
    switchTab,
    applyLang,
    getLang: () => currentLang,
    readOptions,
    applyPreset,
    applySettings,
    setActivePreset,
    syncConditionalUI,
    setStatus,
    setBulkStatus,
  };
}

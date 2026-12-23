export const MODAL_CSS = `
:host {
  all: initial;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color: #e2e8f0;
  line-height: 1.45;
}

*, *::before, *::after {
  box-sizing: border-box;
}

.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(2px);
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.dialog {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 14px;
  padding: 20px 22px;
  max-width: 580px;
  width: 100%;
  max-height: 92vh;
  overflow-y: auto;
  color: #e2e8f0;
  box-shadow: 0 25px 50px rgba(0, 0, 0, 0.5);
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

h2 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 700;
  color: #f8fafc;
}

.badge {
  font-size: 10.5px;
  font-weight: 600;
  color: #93c5fd;
  background: rgba(59, 130, 246, 0.16);
  border: 1px solid rgba(59, 130, 246, 0.35);
  border-radius: 999px;
  padding: 2px 7px;
  white-space: nowrap;
}

.close-btn {
  appearance: none;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  color: #94a3b8;
  font-size: 22px;
  cursor: pointer;
  line-height: 1;
  padding: 2px 6px;
  transition: color 0.15s, background 0.15s;
}

.close-btn:hover {
  color: #f8fafc;
  background: #334155;
}

.tabs {
  display: flex;
  gap: 6px;
  background: #0f172a;
  padding: 4px;
  border-radius: 10px;
  border: 1px solid #334155;
  margin-bottom: 12px;
}

.tab-btn {
  appearance: none;
  flex: 1;
  padding: 7px 10px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.tab-btn:hover {
  color: #e2e8f0;
}

.tab-btn.active {
  background: #3b82f6;
  color: #ffffff;
}

.tab-panel {
  display: none;
}

.tab-panel.active {
  display: block;
}

.status {
  color: #94a3b8;
  font-size: 13px;
  margin: 0 0 12px;
  word-break: break-word;
}

.status.error {
  color: #f87171;
}

.status.ready {
  color: #e2e8f0;
  font-weight: 500;
}

.status.warn {
  color: #fbbf24;
}

.status.done {
  color: #4ade80;
  font-weight: 600;
}

.controls {
  display: none;
}

.stats {
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
  color: #cbd5e1;
  margin-bottom: 12px;
  white-space: pre-line;
  line-height: 1.5;
}

.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.preset-btn {
  appearance: none;
  flex: 1;
  min-width: 120px;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid #475569;
  background: #0f172a;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-align: center;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}

.preset-btn:hover {
  background: #1e293b;
  border-color: #64748b;
  color: #f8fafc;
}

.preset-btn.active {
  background: rgba(59, 130, 246, 0.2);
  border-color: #3b82f6;
  color: #bfdbfe;
}

.general-opts {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-bottom: 12px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  color: #e2e8f0;
}

.check-label {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 13px;
  color: #e2e8f0;
  cursor: pointer;
  user-select: none;
}

.check-label.section-title {
  font-size: 12px;
  font-weight: 700;
  color: #86efac;
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

/* Custom accessible checkbox — 100% immune to host page Tailwind resets */
input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  min-width: 16px;
  border: 1.5px solid #64748b;
  border-radius: 4px;
  background: #0f172a;
  cursor: pointer;
  display: inline-grid;
  place-content: center;
  margin: 0;
  transition: background 0.15s, border-color 0.15s;
}

input[type="checkbox"]:hover {
  border-color: #93c5fd;
}

input[type="checkbox"]:checked {
  background: #3b82f6;
  border-color: #3b82f6;
}

input[type="checkbox"]:checked::after {
  content: "";
  width: 9px;
  height: 5px;
  border-left: 2px solid #ffffff;
  border-bottom: 2px solid #ffffff;
  transform: rotate(-45deg) translateY(-1px);
}

input[type="checkbox"]:focus-visible,
input[type="number"]:focus-visible,
input[type="text"]:focus-visible,
textarea:focus-visible,
select:focus-visible,
button:focus-visible {
  outline: 2px solid #60a5fa;
  outline-offset: 2px;
}

input[type="number"] {
  width: 88px;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid #475569;
  background: #0f172a;
  color: #f8fafc;
  font-size: 12.5px;
}

input[type="text"] {
  width: 100%;
  padding: 6px 9px;
  border-radius: 6px;
  border: 1px solid #475569;
  background: #0f172a;
  color: #f8fafc;
  font-size: 12.5px;
}

.card-section {
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 12px;
}

.section-label {
  font-size: 12px;
  font-weight: 700;
  color: #93c5fd;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

select {
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  padding: 6px 30px 6px 9px;
  border-radius: 6px;
  border: 1px solid #475569;
  background-color: #1e293b;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23cbd5e1' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 9px center;
  color: #f8fafc;
  font-size: 12.5px;
  cursor: pointer;
}

select:disabled,
button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.sub-row {
  display: none;
  margin-top: 9px;
  font-size: 12px;
  color: #cbd5e1;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sub-row.visible {
  display: flex;
}

.trim-options {
  display: none;
  margin-top: 10px;
  flex-direction: column;
  gap: 9px;
  font-size: 12px;
  color: #cbd5e1;
}

.trim-options.visible {
  display: flex;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn {
  appearance: none;
  padding: 8px 12px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 12.5px;
  cursor: pointer;
  border: none;
  transition: filter 0.15s, background 0.15s;
}

.btn:hover:not(:disabled) {
  filter: brightness(1.08);
}

.btn-copy {
  flex: 1;
  min-width: 120px;
  background: #3b82f6;
  color: #ffffff;
}

.btn-copy.copied {
  background: #22c55e;
}

.btn-md {
  flex: 1;
  min-width: 110px;
  background: #10b981;
  color: #ffffff;
}

.btn-warn {
  background: #d97706;
  color: #ffffff;
}

.btn-danger {
  background: #dc2626;
  color: #ffffff;
}

.btn-secondary {
  border: 1px solid #475569;
  background: #0f172a;
  color: #e2e8f0;
}

.btn-ghost {
  border: 1px solid #475569;
  background: transparent;
  color: #cbd5e1;
}

.btn-sm {
  padding: 5px 9px;
  font-size: 11.5px;
}

.preview-wrap {
  display: none;
  margin-top: 12px;
}

.preview-wrap.visible {
  display: block;
}

.preview-ta {
  width: 100%;
  height: 200px;
  background: #0f172a;
  color: #cbd5e1;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 10px;
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  font-size: 11.5px;
  line-height: 1.45;
  resize: vertical;
}

.manual-ta {
  width: 100%;
  height: 60px;
  background: #1e293b;
  color: #e2e8f0;
  border: 1px solid #475569;
  border-radius: 6px;
  padding: 7px 9px;
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  font-size: 11.5px;
  resize: vertical;
  margin-top: 6px;
}

.bulk-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-bottom: 8px;
}

.bulk-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: #94a3b8;
  margin: 6px 0;
}

.bulk-list {
  max-height: 200px;
  overflow-y: auto;
  border: 1px solid #334155;
  border-radius: 8px;
  background: #1e293b;
  padding: 4px;
}

.bulk-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}

.bulk-item:hover {
  background: #334155;
}

.bulk-item-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #e2e8f0;
}

.bulk-item-meta {
  font-size: 10.5px;
  color: #94a3b8;
  white-space: nowrap;
}

.tag-done {
  color: #4ade80;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}

.tag-arch {
  color: #fbbf24;
  font-size: 10.5px;
  white-space: nowrap;
}

.bulk-empty {
  padding: 18px 10px;
  text-align: center;
  font-size: 12px;
  color: #64748b;
}

.progress-wrap {
  display: none;
  margin-top: 10px;
}

.progress-wrap.visible {
  display: block;
}

.progress-track {
  width: 100%;
  height: 8px;
  background: #334155;
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: 6px;
}

.progress-bar {
  height: 100%;
  width: 0%;
  background: #3b82f6;
  transition: width 0.2s ease;
}

.progress-bar.done {
  background: #22c55e;
}

.progress-bar.warn {
  background: #f59e0b;
}

.hint-note {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 6px;
  line-height: 1.4;
}

.footer-note {
  margin-top: 10px;
  font-size: 11px;
  color: #64748b;
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.lang-toggle {
  display: inline-flex;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 7px;
  padding: 2px;
}

.lang-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 10.5px;
  font-weight: 700;
  padding: 3px 7px;
  border-radius: 5px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.lang-btn.active {
  background: #3b82f6;
  color: #ffffff;
}

/* Expandable Advanced Settings Panel */
.advanced-panel {
  border: 1px solid #334155;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.55);
  margin-bottom: 12px;
  overflow: hidden;
}

.advanced-summary {
  list-style: none;
  cursor: pointer;
  padding: 10px 12px;
  font-size: 12px;
  font-weight: 700;
  color: #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  user-select: none;
  transition: background 0.15s, color 0.15s;
}

.advanced-summary::-webkit-details-marker {
  display: none;
}

.advanced-summary::after {
  content: "▸";
  color: #64748b;
  font-size: 12px;
  transition: transform 0.15s ease;
}

.advanced-panel[open] > .advanced-summary {
  border-bottom: 1px solid #334155;
  color: #f8fafc;
}

.advanced-panel[open] > .advanced-summary::after {
  transform: rotate(90deg);
  color: #60a5fa;
}

.advanced-summary:hover {
  background: rgba(30, 41, 59, 0.7);
  color: #f8fafc;
}

.advanced-body {
  padding: 10px 12px 2px;
}

.preset-btn {
  min-width: 96px;
}

.part-tabs {
  display: none;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}

.part-tabs.visible {
  display: flex;
}

.part-tab-btn {
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid #334155;
  background: #0f172a;
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.part-tab-btn:hover {
  border-color: #60a5fa;
  color: #f8fafc;
}

.part-tab-btn.active {
  background: #1d4ed8;
  border-color: #3b82f6;
  color: #ffffff;
}

.adv-footer-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 6px;
}

.btn-xs {
  padding: 4px 9px;
  font-size: 11px;
  border-radius: 6px;
}

.split-options {
  display: none;
  margin-top: 8px;
}

.split-options.visible {
  display: block;
}
`;
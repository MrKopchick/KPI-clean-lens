export const OVERLAY_STYLES = `
:host {
  all: initial !important;
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  pointer-events: none !important;
  z-index: 2147483646 !important;
  display: block !important;
  overflow: visible !important;
}

.cl-overlay-root,
.cl-overlay-root *,
.cl-overlay-root *::before,
.cl-overlay-root *::after {
  box-sizing: border-box;
}

.cl-overlay-root {
  position: fixed;
  inset: 0;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  font-size: 13px;
  line-height: 1.45;
  color: #f8fafc;
  -webkit-font-smoothing: antialiased;
}

.cl-boxes-layer,
.cl-badges-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
}

/* Highlight boxes over detected DOM elements */
.cl-box {
  position: fixed;
  pointer-events: none;
  border-radius: 8px;
  border: 2px solid #f59e0b;
  background: rgba(245, 158, 11, 0.08);
  transition: border-color 180ms ease, background-color 180ms ease, box-shadow 180ms ease;
}

.cl-box--high {
  border-color: #ef4444;
  background: rgba(239, 68, 68, 0.09);
  box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.25);
}

.cl-box--medium {
  border-color: #f59e0b;
  background: rgba(245, 158, 11, 0.08);
  box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.22);
}

.cl-box--low {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.08);
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.22);
}

.cl-box--neutralized {
  border-style: dashed;
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.06);
  box-shadow: none;
}

.cl-box--active {
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.48);
}

.cl-box--focused {
  animation: cl-pulse 900ms ease-out 3;
}

@keyframes cl-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(99, 102, 241, 0.72);
  }
  70% {
    box-shadow: 0 0 0 12px rgba(99, 102, 241, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(99, 102, 241, 0);
  }
}

/* Numbered interactive X-Ray badges */
.cl-badge {
  position: fixed;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  min-width: 24px;
  padding: 0 7px;
  border: 1px solid rgba(248, 250, 252, 0.28);
  border-radius: 999px;
  background: #0f172a;
  color: #ffffff;
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.02em;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(2, 6, 23, 0.45);
  transition: transform 140ms ease, background-color 140ms ease, border-color 140ms ease;
  user-select: none;
}

.cl-badge:hover {
  transform: translateY(-1px) scale(1.06);
}

.cl-badge:focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 2px;
}

.cl-badge--high {
  background: #b91c1c;
  border-color: #fca5a5;
}

.cl-badge--medium {
  background: #b45309;
  border-color: #fcd34d;
}

.cl-badge--low {
  background: #0369a1;
  border-color: #7dd3fc;
}

.cl-badge--neutralized {
  background: #047857;
  border-color: #6ee7b7;
}

.cl-badge--active {
  border-color: #ffffff;
  box-shadow: 0 0 0 2px #6366f1, 0 6px 18px rgba(2, 6, 23, 0.55);
}

/* Interactive Scientific Card popover */
.cl-card {
  position: fixed;
  pointer-events: auto;
  width: 344px;
  max-width: calc(100vw - 24px);
  max-height: calc(100vh - 24px);
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  border: 1px solid #334155;
  background: #0f172a;
  color: #f8fafc;
  box-shadow: 0 20px 50px rgba(2, 6, 23, 0.68), 0 0 0 1px rgba(148, 163, 184, 0.14);
  overflow: hidden;
  z-index: 10;
}

.cl-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid #1e293b;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(99, 102, 241, 0.12));
}

.cl-card-title-wrap {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.cl-card-title-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.cl-card-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  background: #334155;
  color: #f8fafc;
  font-size: 11px;
  font-weight: 700;
}

.cl-card-index--neutralized {
  background: #047857;
}

.cl-card-title {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #f8fafc;
  line-height: 1.3;
}

.cl-card-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.cl-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
  border: 1px solid transparent;
}

.cl-pill--high {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(248, 113, 113, 0.45);
  color: #fecaca;
}

.cl-pill--medium {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(251, 191, 36, 0.45);
  color: #fde68a;
}

.cl-pill--low {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(125, 211, 252, 0.4);
  color: #bae6fd;
}

.cl-pill--neutralized {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(110, 231, 183, 0.48);
  color: #a7f3d0;
}

.cl-pill--meta {
  background: rgba(99, 102, 241, 0.18);
  border-color: rgba(165, 180, 252, 0.38);
  color: #e0e7ff;
}

.cl-close-btn {
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #334155;
  border-radius: 7px;
  background: rgba(15, 23, 42, 0.85);
  color: #cbd5e1;
  font-family: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.cl-close-btn:hover {
  background: #1e293b;
  color: #ffffff;
}

.cl-close-btn:focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 2px;
}

.cl-card-body {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #334155 transparent;
}

.cl-summary {
  margin: 0;
  color: #e2e8f0;
  font-size: 12.5px;
}

.cl-section {
  padding: 9px 10px;
  border-radius: 9px;
  border: 1px solid #1e293b;
  background: rgba(30, 41, 59, 0.6);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cl-section--kahneman {
  border-color: rgba(99, 102, 241, 0.35);
  background: rgba(30, 27, 75, 0.35);
}

.cl-section--mathur {
  border-color: rgba(16, 185, 129, 0.3);
  background: rgba(6, 78, 59, 0.22);
}

.cl-section-label {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94a3b8;
}

.cl-section-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #f1f5f9;
}

.cl-section-text {
  margin: 0;
  font-size: 12px;
  color: #cbd5e1;
}

.cl-kahneman-row {
  font-size: 12px;
  color: #e2e8f0;
}

.cl-kahneman-tag {
  display: inline-block;
  margin-right: 4px;
  font-weight: 700;
  color: #fcd34d;
}

.cl-kahneman-tag--s2 {
  color: #6ee7b7;
}

.cl-citation {
  margin: 2px 0 0;
  font-size: 11px;
  color: #94a3b8;
}

.cl-telemetry-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.cl-metric {
  padding: 6px 8px;
  border-radius: 7px;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid #1e293b;
  min-width: 0;
}

.cl-metric-key {
  font-size: 10.5px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cl-metric-val {
  font-size: 12px;
  font-weight: 700;
  color: #f8fafc;
  word-break: break-word;
}

.cl-card-footer {
  padding: 10px 14px;
  border-top: 1px solid #1e293b;
  background: #0b1120;
}

.cl-action-btn {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: 9px;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, transform 120ms ease;
}

.cl-action-btn:focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 2px;
}

.cl-action-btn--neutralize {
  background: linear-gradient(135deg, #059669, #4f46e5);
  color: #ffffff;
}

.cl-action-btn--neutralize:hover {
  background: linear-gradient(135deg, #047857, #4338ca);
}

.cl-action-btn--restore {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(251, 191, 36, 0.55);
  color: #fde68a;
}

.cl-action-btn--restore:hover {
  background: rgba(245, 158, 11, 0.25);
}

.cl-action-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.cl-toast {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid #334155;
  background: #0f172a;
  color: #f8fafc;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 12px 28px rgba(2, 6, 23, 0.55);
  pointer-events: none;
  z-index: 20;
}
`;

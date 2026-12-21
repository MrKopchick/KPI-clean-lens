import type { CleanLensEngine } from '@cleanlens/core';

/**
 * Generates and downloads a real JSON forensic audit report produced by
 * `CleanLensEngine.exportReportJson()`.
 */
export function downloadAuditReport(engine: CleanLensEngine, prefix = 'cleanlens-report'): string {
  const json = engine.exportReportJson();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${prefix}-${timestamp}.json`;

  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Defer revocation slightly so Safari/Firefox finish initiating the download.
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);

  return filename;
}

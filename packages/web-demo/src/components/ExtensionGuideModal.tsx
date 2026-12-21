import { useEffect } from 'react';
import { Chrome, FolderOpen, ShieldCheck, ToggleRight, X } from 'lucide-react';

interface ExtensionGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function ExtensionGuideModal({ open, onClose }: ExtensionGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-cleanlens-ignore="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cleanlens-ext-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        data-cleanlens-ignore="true"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Chrome className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="cleanlens-ext-title" className="text-base font-bold text-slate-900">
                Chrome-розширення CleanLens (Manifest V3)
              </h2>
              <p className="text-xs text-slate-600">
                Той самий рушій <code className="font-mono">@cleanlens/core</code> поверх реальних сайтів
              </p>
            </div>
          </div>
          <button
            type="button"
            data-cleanlens-ignore="true"
            onClick={onClose}
            aria-label="Закрити інструкцію"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm text-slate-800">
          <ol className="space-y-3">
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-700 text-xs font-bold text-white">
                1
              </span>
              <div>
                <p className="font-semibold text-slate-900">Зберіть розширення (якщо ще не зібране)</p>
                <code className="mt-1 block rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
                  npm.cmd run build
                </code>
              </div>
            </li>

            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-700 text-xs font-bold text-white">
                2
              </span>
              <div className="flex items-start gap-2">
                <ToggleRight className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
                <p>
                  Відкрийте <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">chrome://extensions</code> у Google Chrome та увімкніть перемикач <strong>«Режим розробника»</strong> (Developer mode).
                </p>
              </div>
            </li>

            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-700 text-xs font-bold text-white">
                3
              </span>
              <div className="flex items-start gap-2">
                <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
                <p>
                  Натисніть <strong>«Завантажити розпаковане»</strong> (Load unpacked) і виберіть папку{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold">
                    packages/extension/dist
                  </code>
                  .
                </p>
              </div>
            </li>

            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                4
              </span>
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <p>
                  Перейдіть на будь-який інтернет-магазин та натисніть іконку CleanLens: оверлей ізольовано у Shadow DOM (<code className="font-mono text-xs">&lt;cleanlens-overlay&gt;</code>), тож стилі сайту не ламаються.
                </p>
              </div>
            </li>
          </ol>

          <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-950">
            <strong>Порада для демонстрації:</strong> на системних сторінках Chrome (<code className="font-mono">chrome://</code>, Chrome Web Store) розширення коректно показує пояснення без помилок.
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            data-cleanlens-ignore="true"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Зрозуміло
          </button>
        </div>
      </div>
    </div>
  );
}

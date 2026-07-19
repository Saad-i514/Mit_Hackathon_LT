'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import type { ToastMsg } from '@/lib/toast';

const ICON = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info } as const;
const STYLE = {
  success: 'border-l-seal', error: 'border-l-brand', warning: 'border-l-gold', info: 'border-l-sand-400',
} as const;
const ICON_COLOR = { success: 'text-seal', error: 'text-brand', warning: 'text-gold', info: 'text-sand-500' } as const;

export default function Toaster() {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<ToastMsg>).detail;
      setToasts((p) => [...p.slice(-3), t]);
      setTimeout(() => setToasts((p) => p.filter((x) => x.id !== t.id)), 4600);
    };
    window.addEventListener('rd_toast', on as EventListener);
    return () => window.removeEventListener('rd_toast', on as EventListener);
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => {
        const Icon = ICON[t.type];
        return (
          <div key={t.id} role="status" className={`toast-in pointer-events-auto flex items-start gap-2.5 rounded-xl border border-l-4 border-sand-200 bg-surface px-3.5 py-3 shadow-lg ${STYLE[t.type]}`}>
            <Icon size={17} className={`mt-0.5 shrink-0 ${ICON_COLOR[t.type]}`} aria-hidden />
            <p className="flex-1 text-sm leading-snug text-ink">{t.message}</p>
            <button onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))} aria-label="Dismiss" className="text-sand-400 transition hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"><X size={14} /></button>
          </div>
        );
      })}
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Lock, Ban, ScanLine, Check } from 'lucide-react';

const POINTS = [
  { Icon: ScanLine, t: 'We extract, you confirm', d: 'We read allowlisted fields and show their evidence. You confirm or correct each one before anything is used.' },
  { Icon: Ban, t: 'No eligibility decision', d: 'RealDoor never approves, denies, scores, or ranks. It compares to a published number; a human decides.' },
  { Icon: Lock, t: 'Encrypted & minimal', d: 'Only allowlisted fields are stored, encrypted per session. We never train on your data, and you can delete everything anytime.' },
];

export default function ConsentGate() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (typeof window !== 'undefined' && !localStorage.getItem('rd_consent')) setShow(true); }, []);
  if (!show) return null;

  const accept = async () => {
    setBusy(true);
    try { localStorage.setItem('rd_consent', new Date().toISOString()); await fetch('/api/consent', { method: 'POST' }); } catch { /* proceed anyway */ }
    setShow(false);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-sand-200 bg-paper px-6 py-4">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-brand text-white"><ShieldCheck size={18} /></span>
          <h2 id="consent-title" className="text-base font-semibold text-ink">Before you start</h2>
        </div>
        <div className="px-6 py-5">
          <p className="text-sm text-sand-700">A quick note on how RealDoor handles your information. This is a synthetic-data demo — please don&apos;t upload a real person&apos;s document.</p>
          <ul className="mt-4 space-y-3">
            {POINTS.map(({ Icon, t, d }) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand"><Icon size={15} /></span>
                <div><div className="text-sm font-medium text-ink">{t}</div><div className="text-xs leading-relaxed text-sand-600">{d}</div></div>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col-reverse items-center gap-3 border-t border-sand-200 bg-paper px-6 py-4 sm:flex-row sm:justify-between">
          <Link href="/transparency" className="text-sm font-medium text-sand-600 underline hover:text-ink">See our guarantees</Link>
          <button onClick={accept} disabled={busy} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60 sm:w-auto">
            <Check size={15} /> I understand — continue
          </button>
        </div>
      </div>
    </div>
  );
}

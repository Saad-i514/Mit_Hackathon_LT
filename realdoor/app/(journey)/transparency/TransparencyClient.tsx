'use client';
import { useEffect, useState } from 'react';
import { FEATURE_REGISTRY } from '@/lib/registry/features';
import { ShieldCheck, CheckCircle2, XCircle, Lock, Ban, ScanLine, Layers, RefreshCw, FileCheck2, Trash2, Loader2, Gauge } from 'lucide-react';
import calibration from '@/db/seed/calibration.json';

interface Ev { seq: number; event_type: string; payload: Record<string, unknown>; hash: string; prev_hash: string; created_at: string }
interface Audit { events: Ev[]; result: { valid: boolean; reason?: string; brokenAt?: number } }

const EVENT_LABEL: Record<string, string> = {
  session_created: 'Session created', consent_granted: 'Consent granted', document_uploaded: 'Document uploaded',
  extraction_completed: 'Extraction completed', field_confirmed: 'Field confirmed', field_corrected: 'Field corrected',
  field_abstained: 'Field abstained', rule_queried: 'Rule queried', calculation_run: 'Calculation run',
  injection_blocked: 'Injection blocked', refusal_issued: 'Refusal issued', packet_exported: 'Packet exported', session_deleted: 'Session deleted',
};

const GUARANTEES = [
  { Icon: Ban, t: 'No eligibility verdict', d: 'The output schema is strict and has no eligible / approved / score / rank field. A verdict is structurally impossible.' },
  { Icon: ScanLine, t: 'Evidence, not assertions', d: 'Every value is located on the page from the text layer or OCR — never model-generated coordinates. Unlocatable values abstain.' },
  { Icon: Layers, t: 'Four injection layers', d: 'Structural fencing, capability starvation (no tools), a pre-flight detector, and post-flight invariants. Attacks are surfaced, not silently stripped.' },
  { Icon: Lock, t: 'Encrypted & minimal', d: 'Only allowlisted fields persist, AES-256-GCM encrypted per session. Names/addresses stay out of logs and default off in the packet.' },
  { Icon: Trash2, t: 'Crypto-shredding delete', d: 'Deleting a session destroys its wrapped key and every field row, leaving only a terminal ledger event with no personal data.' },
  { Icon: FileCheck2, t: 'Tamper-evident ledger', d: 'Every action is hash-chained and append-only (enforced by a database trigger). Verify the chain below at any time.' },
];

export default function TransparencyClient() {
  const [audit, setAudit] = useState<Audit | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => { setBusy(true); try { setAudit(await (await fetch('/api/audit')).json()); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="mb-5">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink"><ShieldCheck className="text-brand" /> Transparency &amp; Trust</h1>
        <p className="mt-1 max-w-2xl text-sm text-sand-700">Every feature we compute, every guarantee we make, and a tamper-evident record of everything that happened in your session — published, not asserted.</p>
      </div>

      {/* Guarantees */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GUARANTEES.map(({ Icon, t, d }) => (
          <div key={t} className="rounded-2xl border border-sand-200 bg-surface p-5 shadow-sm">
            <Icon size={20} className="text-brand" />
            <h3 className="mt-3 text-sm font-semibold text-ink">{t}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-sand-600">{d}</p>
          </div>
        ))}
      </div>

      {/* Confidence calibration */}
      <section className="mt-8">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-ink"><Gauge size={18} className="text-brand" /> Confidence calibration</h2>
        <p className="mb-3 text-sm text-sand-600">We measured whether our per-field confidence matches reality across {calibration.n} extracted fields. A low ECE means confidence tracks accuracy — the system isn’t overconfident.</p>
        <div className="grid gap-px overflow-hidden rounded-2xl border border-sand-200 bg-sand-200 sm:grid-cols-3">
          <div className="bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-sand-500">Expected calibration error</div><div className="tabnum mt-1 font-mono text-lg font-bold text-seal">{calibration.ece}</div></div>
          <div className="bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-sand-500">Accuracy</div><div className="tabnum mt-1 font-mono text-lg font-bold text-ink">{(calibration.overall_accuracy * 100).toFixed(1)}%</div></div>
          <div className="bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-sand-500">Fields measured</div><div className="tabnum mt-1 font-mono text-lg font-bold text-ink">{calibration.n}</div></div>
        </div>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-sand-200 bg-surface shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-200 bg-sand-50 text-[11px] uppercase tracking-wide text-sand-500">
              <tr><th className="px-4 py-2.5 font-semibold">Confidence bin</th><th className="px-4 py-2.5 font-semibold">Fields</th><th className="px-4 py-2.5 font-semibold">Mean confidence</th><th className="px-4 py-2.5 font-semibold">Actual accuracy</th></tr>
            </thead>
            <tbody className="divide-y divide-sand-100">
              {calibration.bins.map((b) => (
                <tr key={b.range}>
                  <td className="px-4 py-2.5 font-mono text-xs">{b.range}</td>
                  <td className="px-4 py-2.5 tabnum">{b.count}</td>
                  <td className="px-4 py-2.5 tabnum font-mono">{(b.confidence * 100).toFixed(1)}%</td>
                  <td className="px-4 py-2.5"><span className="inline-flex items-center gap-2"><span className="h-1.5 w-24 rounded-full bg-sand-100"><span className="block h-full rounded-full bg-seal" style={{ width: `${b.accuracy * 100}%` }} /></span><span className="tabnum font-mono text-xs">{(b.accuracy * 100).toFixed(1)}%</span></span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-sand-500">Measured offline against the gold field set. ECE = Σ (bin share × |accuracy − confidence|). Lower is better; 0 is perfect.</p>
      </section>

      {/* Feature registry */}
      <section className="mt-8">
        <h2 className="mb-1 text-lg font-semibold text-ink">Feature registry</h2>
        <p className="mb-3 text-sm text-sand-600">No hidden proxies. Every computed feature is published with its purpose and source — and none uses a protected or demographic trait.</p>
        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-sand-200 bg-sand-50 text-[11px] uppercase tracking-wide text-sand-500">
                <tr><th className="px-4 py-2.5 font-semibold">Feature</th><th className="px-4 py-2.5 font-semibold">Purpose</th><th className="px-4 py-2.5 font-semibold">Source</th><th className="px-4 py-2.5 font-semibold">Protected trait</th></tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {FEATURE_REGISTRY.map((f) => (
                  <tr key={f.feature} className="align-top">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-ink">{f.feature}</td>
                    <td className="px-4 py-3 text-sand-700">{f.purpose}</td>
                    <td className="px-4 py-3 text-sand-600">{f.source}</td>
                    <td className="px-4 py-3"><span className="inline-flex items-center gap-1 rounded-full bg-seal-soft px-2 py-0.5 text-xs font-medium text-seal"><CheckCircle2 size={12} /> No</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Audit ledger */}
      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold text-ink">Audit ledger</h2>
          {audit && (
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${audit.result.valid ? 'border-seal/30 bg-seal-soft text-seal' : 'border-brand/30 bg-brand-50 text-brand'}`}>
              {audit.result.valid ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
              {audit.result.valid ? 'Chain verified' : `Broken at #${audit.result.brokenAt}`}
            </span>
          )}
          <button onClick={load} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-sand-300 bg-surface px-3 py-1.5 text-sm font-medium text-ink shadow-sm transition hover:bg-sand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Verify integrity
          </button>
        </div>
        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-sm">
          {!audit || audit.events.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-sand-500">No events yet. Start in <a href="/profile" className="font-medium text-brand underline">Profile</a> — every action is recorded here.</p>
          ) : (
            <ol className="divide-y divide-sand-100">
              {audit.events.map((e) => (
                <li key={e.seq} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                  <span className="font-mono text-xs text-sand-400">#{String(e.seq).padStart(2, '0')}</span>
                  <span className="font-medium text-ink">{EVENT_LABEL[e.event_type] ?? e.event_type}</span>
                  {Object.entries(e.payload).length > 0 && (
                    <span className="text-xs text-sand-500">{Object.entries(e.payload).map(([k, v]) => `${k}: ${v}`).join(' · ')}</span>
                  )}
                  <span className="ml-auto font-mono text-[10px] text-sand-400" title={e.hash}>{e.hash.slice(0, 12)}…</span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <p className="mt-2 text-xs text-sand-500">hash = sha256(prev_hash ‖ seq ‖ event_type ‖ payload). Payloads carry field <em>names</em> and counts only — never values or document text.</p>
      </section>
    </div>
  );
}

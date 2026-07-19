'use client';
import { useEffect, useState } from 'react';
import { FEATURE_REGISTRY } from '@/lib/registry/features';
import { ShieldCheck, CheckCircle2, XCircle, Lock, Ban, ScanLine, Layers, RefreshCw, FileCheck2, Trash2, Loader2, Gauge } from 'lucide-react';
import calibration from '@/db/seed/calibration.json';
import { useLang, t as tr } from '@/lib/i18n';

interface Ev { seq: number; event_type: string; payload: Record<string, unknown>; hash: string; prev_hash: string; created_at: string }
interface Audit { events: Ev[]; result: { valid: boolean; reason?: string; brokenAt?: number } }

const EVENT_LABEL: Record<string, string> = {
  session_created: 'Session created', consent_granted: 'Consent granted', document_uploaded: 'Document uploaded',
  extraction_completed: 'Extraction completed', field_confirmed: 'Field confirmed', field_corrected: 'Field corrected',
  field_abstained: 'Field abstained', rule_queried: 'Rule queried', calculation_run: 'Calculation run',
  injection_blocked: 'Injection blocked', refusal_issued: 'Refusal issued', packet_exported: 'Packet exported', session_deleted: 'Session deleted',
};

const GUARANTEES = [
  { Icon: Ban, tk: 'tg1t', dk: 'tg1d' },
  { Icon: ScanLine, tk: 'tg2t', dk: 'tg2d' },
  { Icon: Layers, tk: 'tg3t', dk: 'tg3d' },
  { Icon: Lock, tk: 'tg4t', dk: 'tg4d' },
  { Icon: Trash2, tk: 'tg5t', dk: 'tg5d' },
  { Icon: FileCheck2, tk: 'tg6t', dk: 'tg6d' },
];

export default function TransparencyClient() {
  const [lang] = useLang();
  const [audit, setAudit] = useState<Audit | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => { setBusy(true); try { setAudit(await (await fetch('/api/audit')).json()); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="mb-5">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink"><ShieldCheck className="text-brand" /> {tr(lang, 't_title')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-sand-700">{tr(lang, 't_sub')}</p>
      </div>

      {/* Guarantees */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GUARANTEES.map(({ Icon, tk, dk }) => (
          <div key={tk} className="rounded-2xl border border-sand-200 bg-surface p-5 shadow-sm">
            <Icon size={20} className="text-brand" />
            <h3 className="mt-3 text-sm font-semibold text-ink">{tr(lang, tk)}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-sand-600">{tr(lang, dk)}</p>
          </div>
        ))}
      </div>

      {/* Confidence calibration */}
      <section className="mt-8">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-ink"><Gauge size={18} className="text-brand" /> {tr(lang, 'calib_title')}</h2>
        <p className="mb-3 text-sm text-sand-600">{tr(lang, 'calib_sub').replace('{n}', String(calibration.n))}</p>
        <div className="grid gap-px overflow-hidden rounded-2xl border border-sand-200 bg-sand-200 sm:grid-cols-3">
          <div className="bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-sand-500">{tr(lang, 'calib_ece')}</div><div className="tabnum mt-1 font-mono text-lg font-bold text-seal">{calibration.ece}</div></div>
          <div className="bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-sand-500">{tr(lang, 'calib_acc')}</div><div className="tabnum mt-1 font-mono text-lg font-bold text-ink">{(calibration.overall_accuracy * 100).toFixed(1)}%</div></div>
          <div className="bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-sand-500">{tr(lang, 'calib_fields')}</div><div className="tabnum mt-1 font-mono text-lg font-bold text-ink">{calibration.n}</div></div>
        </div>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-sand-200 bg-surface shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-sand-200 bg-sand-50 text-[11px] uppercase tracking-wide text-sand-500">
              <tr><th className="px-4 py-2.5 font-semibold">{tr(lang, 'calib_bin')}</th><th className="px-4 py-2.5 font-semibold">{tr(lang, 'calib_count')}</th><th className="px-4 py-2.5 font-semibold">{tr(lang, 'calib_meanconf')}</th><th className="px-4 py-2.5 font-semibold">{tr(lang, 'calib_actual')}</th></tr>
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
        <p className="mt-2 text-xs text-sand-500">{tr(lang, 'calib_note')}</p>
      </section>

      {/* Feature registry */}
      <section className="mt-8">
        <h2 className="mb-1 text-lg font-semibold text-ink">{tr(lang, 'reg_title')}</h2>
        <p className="mb-3 text-sm text-sand-600">{tr(lang, 'reg_sub')}</p>
        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-sand-200 bg-sand-50 text-[11px] uppercase tracking-wide text-sand-500">
                <tr><th className="px-4 py-2.5 font-semibold">{tr(lang, 'reg_feature')}</th><th className="px-4 py-2.5 font-semibold">{tr(lang, 'reg_purpose')}</th><th className="px-4 py-2.5 font-semibold">{tr(lang, 'reg_source')}</th><th className="px-4 py-2.5 font-semibold">{tr(lang, 'reg_protected')}</th></tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {FEATURE_REGISTRY.map((f) => (
                  <tr key={f.feature} className="align-top">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-ink">{f.feature}</td>
                    <td className="px-4 py-3 text-sand-700">{f.purpose}</td>
                    <td className="px-4 py-3 text-sand-600">{f.source}</td>
                    <td className="px-4 py-3"><span className="inline-flex items-center gap-1 rounded-full bg-seal-soft px-2 py-0.5 text-xs font-medium text-seal"><CheckCircle2 size={12} /> {tr(lang, 'reg_no')}</span></td>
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
          <h2 className="text-lg font-semibold text-ink">{tr(lang, 'audit_title')}</h2>
          {audit && (
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${audit.result.valid ? 'border-seal/30 bg-seal-soft text-seal' : 'border-brand/30 bg-brand-50 text-brand'}`}>
              {audit.result.valid ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
              {audit.result.valid ? tr(lang, 'chain_verified') : `${tr(lang, 'chain_broken')} #${audit.result.brokenAt}`}
            </span>
          )}
          <button onClick={load} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-sand-300 bg-surface px-3 py-1.5 text-sm font-medium text-ink shadow-sm transition hover:bg-sand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} {tr(lang, 'verify_btn')}
          </button>
        </div>
        <div className="overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-sm">
          {!audit || audit.events.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-sand-500">{tr(lang, 'audit_empty_a')} <a href="/profile" className="font-medium text-brand underline">Profile</a> {tr(lang, 'audit_empty_b')}</p>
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
        <p className="mt-2 text-xs text-sand-500">{tr(lang, 'audit_note')}</p>
      </section>
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, HelpCircle, Download, Trash2, ClipboardList, ShieldCheck, FileJson, Copy, Check, SlidersHorizontal } from 'lucide-react';
import { toast } from '@/lib/toast';
import { useLang, t as tr } from '@/lib/i18n';

interface CField { documentId: string; field: string; value: string | null }
interface ChecklistItem { doc_type: string; status: string; label: string; anchor?: string | null }
interface Trace { label: string; operation?: string; result: number | string; unit: string }
interface ComputeResult { submission?: { household_id: string; annualized_income: number; comparison: string; readiness_status: string; citations: { rule_id: string; source_locator: string; effective_date: string | null }[] }; review_reasons?: string[]; traces?: Trace[]; household_size?: number; error?: string }

const SENSITIVE = new Set(['person_name', 'address']);
const ST = {
  present: { Icon: CheckCircle2, cls: 'text-seal', chip: 'bg-seal-soft text-seal border-seal/30' },
  missing: { Icon: XCircle, cls: 'text-brand', chip: 'bg-brand-50 text-brand border-brand-100' },
  expired: { Icon: AlertTriangle, cls: 'text-gold', chip: 'bg-gold-soft text-gold border-gold/30' },
  unknown: { Icon: HelpCircle, cls: 'text-sand-500', chip: 'bg-sand-100 text-sand-600 border-sand-200' },
} as const;
const stOf = (s: string) => ST[s as keyof typeof ST] ?? ST.unknown;

export default function PrepareClient() {
  const [lang] = useLang();
  const [fields, setFields] = useState<CField[]>([]);
  const [compute, setCompute] = useState<ComputeResult | null>(null);
  const [checklist, setChecklist] = useState<{ household_id: string | null; cutoff: string; items: ChecklistItem[] } | null>(null);
  const [exclude, setExclude] = useState<Set<string>>(new Set(['person_name', 'address']));
  const [deleted, setDeleted] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [whatIf, setWhatIf] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      setFields((await (await fetch('/api/fields')).json()).fields ?? []);
      setCompute(await (await fetch('/api/compute', { method: 'POST' })).json());
      setChecklist(await (await fetch('/api/checklist', { method: 'POST' })).json());
    })();
  }, []);

  const toggle = (key: string) => setExclude((s) => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const included = (key: string) => !exclude.has(key);

  async function download() {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    let page = pdf.addPage([612, 792]); let y = 752;
    const ink = rgb(0.10, 0.086, 0.066);
    const line = (t: string, size = 10, f = font) => { if (y < 48) { page = pdf.addPage([612, 792]); y = 752; } page.drawText(t, { x: 42, y, size, font: f, color: ink }); y -= size + 6; };
    line('RealDoor — Readiness Packet', 18, bold);
    line(`Renter-prepared. This is NOT an application and NOT an eligibility decision.  ${new Date().toISOString().slice(0, 10)}`, 9);
    y -= 6;
    if (included('fields')) {
      line('Confirmed fields', 13, bold);
      for (const f of fields) { if (SENSITIVE.has(f.field) && !included(f.field)) continue; line(`  ${f.field}: ${f.value ?? '—'}  (${f.documentId})`); }
      y -= 6;
    }
    if (included('calc') && compute?.traces) { line('Calculation', 13, bold); for (const t of compute.traces) line(`  ${t.label}: ${t.operation ? t.operation + ' = ' : ''}${t.result} ${t.unit}`); y -= 6; }
    if (included('result') && compute?.submission) {
      line('Comparison (not a decision)', 13, bold);
      line(`  annualized_income ${compute.submission.annualized_income}  ${compute.submission.comparison}  ${compute.submission.readiness_status}${compute.review_reasons?.length ? ' (' + compute.review_reasons.join(', ') + ')' : ''}`);
      y -= 6;
    }
    if (included('citations') && compute?.submission) { line('Citations', 13, bold); for (const c of compute.submission.citations) line(`  ${c.rule_id} · ${c.source_locator}${c.effective_date ? ' · eff. ' + c.effective_date : ''}`); y -= 6; }
    if (included('checklist') && checklist) { line('Checklist', 13, bold); for (const it of checklist.items) line(`  ${it.status.toUpperCase()} · ${it.doc_type.replace(/_/g, ' ')} — ${it.label}`); }
    const bytes = await pdf.save();
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = 'realdoor-readiness-packet.pdf'; a.click(); URL.revokeObjectURL(url);
    toast('Readiness packet downloaded', 'success');
  }

  function downloadJson() {
    if (!compute?.submission) return;
    const blob = new Blob([JSON.stringify(compute.submission, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'realdoor-submission.json'; a.click(); URL.revokeObjectURL(url);
  }
  async function copyJson() {
    if (!compute?.submission) return;
    try { await navigator.clipboard.writeText(JSON.stringify(compute.submission, null, 2)); setCopied(true); setTimeout(() => setCopied(false), 1500); toast('Submission JSON copied', 'success'); } catch { toast('Clipboard was blocked by the browser', 'error'); }
  }

  async function del() {
    const r = await (await fetch('/api/session', { method: 'DELETE' })).json();
    setDeleted(r.fields ?? 0); setFields([]); setCompute(null); setChecklist(null);
    toast(`Deleted — ${r.fields ?? 0} field rows zeroed and the key shredded`, 'success');
  }

  const SECTIONS = [['fields', 'pkt_fields'], ['calc', 'pkt_calc'], ['result', 'pkt_result'], ['citations', 'pkt_citations'], ['checklist', 'pkt_checklist']] as const;
  const ckLabel = (status: string, fallback: string) => status === 'present' ? tr(lang, 'ck_present') : status === 'missing' ? tr(lang, 'ck_missing') : status === 'unknown' ? tr(lang, 'ck_unknown') : status === 'expired' ? (lang === 'es' ? 'Vencido' : 'Expired') : fallback;
  const sub = compute?.submission;
  const threshold = compute?.traces?.find((t) => /limit/i.test(t.label))?.result;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{tr(lang, 'pr_title')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-sand-700">{tr(lang, 'pr_sub')}</p>
      </div>

      {/* KPI tiles */}
      {sub && (
        <div className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-sand-200 bg-sand-200 sm:grid-cols-4">
          <Kpi label={tr(lang, 'kpi_household')} value={sub.household_id + (compute?.household_size ? ` · ${compute.household_size}` : '')} />
          <Kpi label={tr(lang, 'kpi_income')} value={`$${sub.annualized_income.toLocaleString()}`} />
          <Kpi label={tr(lang, 'kpi_threshold')} value={typeof threshold === 'number' ? `$${threshold.toLocaleString()}` : '—'} />
          <Kpi label={tr(lang, 'kpi_readiness')} value={sub.readiness_status.replace(/_/g, ' ')} tone={sub.readiness_status === 'READY_TO_REVIEW' ? 'seal' : 'gold'} />
        </div>
      )}

      {/* What-if explorer */}
      {sub && typeof threshold === 'number' && (() => {
        const wi = whatIf ?? sub.annualized_income;
        const below = wi <= threshold;
        return (
          <section aria-label="What-if" className="mb-5 rounded-2xl border border-sand-200 bg-surface p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><SlidersHorizontal size={16} className="text-brand" /> {tr(lang, 'whatif_title')}</h2>
            <p className="mb-3 mt-1 text-xs text-sand-600">{tr(lang, 'whatif_sub')}</p>
            <div className="flex items-center gap-4">
              <input type="range" min={0} max={Math.round(threshold * 1.6)} step={100} value={wi} onChange={(e) => setWhatIf(Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer accent-brand" aria-label="Hypothetical annual income" />
              <div className="w-40 shrink-0 text-right">
                <div className="tabnum font-mono text-lg font-bold text-ink">${wi.toLocaleString()}</div>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${below ? 'bg-seal-soft text-seal' : 'bg-gold-soft text-gold'}`}>{below ? 'below_or_equal' : 'above'}</span>
              </div>
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-sand-500"><span>$0</span><span>{tr(lang, 'kpi_threshold')} ${threshold.toLocaleString()}</span><span>${Math.round(threshold * 1.6).toLocaleString()}</span></div>
            {whatIf !== null && whatIf !== sub.annualized_income && <button onClick={() => setWhatIf(null)} className="mt-2 text-xs font-medium text-brand hover:underline">{tr(lang, 'whatif_reset')} ${sub.annualized_income.toLocaleString()}</button>}
          </section>
        );
      })()}

      {/* Checklist */}
      <section aria-label="Checklist" className="rounded-2xl border border-sand-200 bg-surface p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink"><ClipboardList size={16} className="text-brand" /> {tr(lang, 'checklist_title')}
          {checklist?.household_id && <span className="rounded-full bg-sand-100 px-2 py-0.5 text-xs font-medium text-sand-600">{checklist.household_id}</span>}
          {checklist?.cutoff && <span className="ml-auto text-[11px] text-sand-500">{tr(lang, 'checklist_cutoff')} <span className="font-mono">{checklist.cutoff}</span></span>}
        </h2>
        {!checklist?.items?.length ? (
          <p className="text-sm text-sand-500">{tr(lang, 'checklist_first')} <a href="/profile" className="font-medium text-brand underline">{tr(lang, 'nav_profile')}</a>.</p>
        ) : (
          <ul className="divide-y divide-sand-100">
            {checklist.items.map((it) => {
              const s = stOf(it.status);
              return (
                <li key={it.doc_type} className="flex items-center gap-3 py-2.5">
                  <s.Icon size={18} className={s.cls} aria-hidden />
                  <span className="text-sm font-medium capitalize text-ink">{it.doc_type.replace(/_/g, ' ')}</span>
                  <span className={`ml-auto rounded-full border px-2 py-0.5 text-[11px] font-medium ${s.chip}`}>{ckLabel(it.status, it.label)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Packet builder */}
      {sub && (
        <section aria-label="Packet" className="mt-5 rounded-2xl border border-sand-200 bg-surface p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck size={16} className="text-seal" /> {tr(lang, 'packet_title')}</h2>
          <div className="flex flex-wrap gap-2">
            {SECTIONS.map(([k, label]) => (
              <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${included(k) ? 'border-ink bg-ink text-sand-50' : 'border-sand-200 text-sand-700 hover:bg-sand-50'}`}>
                <input type="checkbox" checked={included(k)} onChange={() => toggle(k)} className="sr-only" /> {tr(lang, label)}
              </label>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {[...SENSITIVE].map((f) => fields.some((x) => x.field === f) && (
              <label key={f} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${included(f) ? 'border-brand bg-brand text-white' : 'border-brand/40 bg-brand-50 text-brand'}`}>
                <input type="checkbox" checked={included(f)} onChange={() => toggle(f)} className="sr-only" /> {f.replace('_', ' ')} <span className="text-[10px] opacity-80">{tr(lang, 'pkt_sensitive')}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button onClick={download} className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
              <Download size={16} /> {tr(lang, 'download_pdf')}
            </button>
            <button onClick={downloadJson} className="inline-flex items-center gap-2 rounded-lg border border-sand-300 bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-sm transition hover:bg-sand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              <FileJson size={16} /> {tr(lang, 'submission_json')}
            </button>
            <button onClick={copyJson} className="inline-flex items-center gap-2 rounded-lg border border-sand-300 bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-sm transition hover:bg-sand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              {copied ? <Check size={16} className="text-seal" /> : <Copy size={16} />} {copied ? tr(lang, 'copied') : tr(lang, 'copy')}
            </button>
          </div>
        </section>
      )}

      {/* Danger zone */}
      <section aria-label="Delete session" className="mt-5 rounded-2xl border border-brand/30 bg-brand-50/60 p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-brand"><Trash2 size={16} /> {tr(lang, 'danger_title')}</h2>
        <p className="mt-1 text-sm text-brand-dark/80">{tr(lang, 'danger_sub')}</p>
        <button onClick={del} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-brand/40 bg-surface px-4 py-2 text-sm font-semibold text-brand shadow-sm transition hover:bg-brand hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <Trash2 size={15} /> {tr(lang, 'danger_btn')}
        </button>
        {deleted !== null && <p role="alert" className="mt-2 flex items-center gap-1.5 font-mono text-sm text-seal"><CheckCircle2 size={15} /> {lang === 'es' ? `Eliminadas ${deleted} filas de campos. El conteo ahora es cero.` : `Deleted ${deleted} field rows. Row count is now zero.`}</p>}
      </section>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'seal' | 'gold' }) {
  const t = tone === 'seal' ? 'text-seal' : tone === 'gold' ? 'text-gold' : 'text-ink';
  return (
    <div className="bg-surface px-4 py-3">
      <div className="text-[11px] uppercase tracking-wide text-sand-500">{label}</div>
      <div className={`tabnum mt-1 font-mono text-sm font-semibold ${t}`}>{value}</div>
    </div>
  );
}

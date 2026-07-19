'use client';
import { useEffect, useState } from 'react';

interface CField { documentId: string; field: string; value: string | null }
interface ChecklistItem { doc_type: string; status: string; label: string; anchor?: string | null }
interface Trace { label: string; operation?: string; result: number | string; unit: string }
interface ComputeResult { submission?: { household_id: string; annualized_income: number; comparison: string; readiness_status: string; citations: { rule_id: string; source_locator: string; effective_date: string | null }[] }; review_reasons?: string[]; traces?: Trace[]; error?: string }

const SENSITIVE = new Set(['person_name', 'address']);
const STATUS_STYLE: Record<string, { icon: string; cls: string }> = {
  present: { icon: '✓', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  missing: { icon: '✕', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  expired: { icon: '⚠', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  unknown: { icon: '?', cls: 'bg-slate-50 text-slate-600 border-slate-200' },
};

export default function PrepareClient() {
  const [fields, setFields] = useState<CField[]>([]);
  const [compute, setCompute] = useState<ComputeResult | null>(null);
  const [checklist, setChecklist] = useState<{ household_id: string | null; cutoff: string; items: ChecklistItem[] } | null>(null);
  const [exclude, setExclude] = useState<Set<string>>(new Set(['person_name', 'address']));
  const [deleted, setDeleted] = useState<number | null>(null);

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
    const ink = rgb(0.06, 0.09, 0.16);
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
    if (included('checklist') && checklist) { line('Checklist', 13, bold); for (const it of checklist.items) line(`  ${STATUS_STYLE[it.status]?.icon ?? '·'} ${it.doc_type.replace(/_/g, ' ')} — ${it.label}`); }
    const bytes = await pdf.save();
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = 'realdoor-readiness-packet.pdf'; a.click(); URL.revokeObjectURL(url);
  }

  async function del() {
    const r = await (await fetch('/api/session', { method: 'DELETE' })).json();
    setDeleted(r.fields ?? 0); setFields([]); setCompute(null); setChecklist(null);
  }

  const SECTIONS = [['fields', 'Confirmed fields'], ['calc', 'Calculation'], ['result', 'Comparison'], ['citations', 'Citations'], ['checklist', 'Checklist']] as const;
  const hasData = !!compute?.submission;

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Prepare</h1>
      <p className="mt-1 text-sm text-slate-500">Review the checklist, choose what to include, and download a packet you control. No send path exists — download only.</p>

      {/* Checklist */}
      <section aria-label="Checklist" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">Document checklist{checklist?.household_id ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">{checklist.household_id}</span> : null}</h2>
        {!checklist?.items?.length ? (
          <p className="text-sm text-slate-400">Confirm some fields in <a href="/profile" className="text-indigo-600 underline">Profile</a> first.</p>
        ) : (
          <ul className="space-y-2">
            {checklist.items.map((it) => {
              const st = STATUS_STYLE[it.status] ?? STATUS_STYLE.unknown!;
              return (
                <li key={it.doc_type} className="flex items-center gap-3">
                  <span className={`grid h-6 w-6 place-items-center rounded-full border text-xs font-bold ${st.cls}`} aria-hidden>{st.icon}</span>
                  <span className="text-sm font-medium capitalize text-slate-800">{it.doc_type.replace(/_/g, ' ')}</span>
                  <span className="text-xs text-slate-400">— {it.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Packet */}
      {hasData && (
        <section aria-label="Packet" className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Build your packet</h2>
          <div className="flex flex-wrap gap-3">
            {SECTIONS.map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700">
                <input type="checkbox" checked={included(k)} onChange={() => toggle(k)} className="h-4 w-4 rounded accent-indigo-600" /> {label}
              </label>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3">
            {[...SENSITIVE].map((f) => fields.some((x) => x.field === f) && (
              <label key={f} className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm text-rose-700">
                <input type="checkbox" checked={included(f)} onChange={() => toggle(f)} className="h-4 w-4 rounded accent-rose-600" /> include {f.replace('_', ' ')} <span className="text-xs">(sensitive · off by default)</span>
              </label>
            ))}
          </div>
          <button onClick={download} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
            <span aria-hidden>⬇</span> Download packet (PDF)
          </button>
        </section>
      )}

      {/* Danger zone */}
      <section aria-label="Delete session" className="mt-5 rounded-2xl border border-rose-200 bg-rose-50/50 p-5">
        <h2 className="text-sm font-semibold text-rose-800">Delete everything</h2>
        <p className="mt-1 text-sm text-rose-700/80">Hard-deletes all fields and crypto-shreds the encryption key. This cannot be undone.</p>
        <button onClick={del} className="mt-3 rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 shadow-sm transition hover:bg-rose-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">Delete session</button>
        {deleted !== null && <p role="alert" className="mt-2 font-mono text-sm text-emerald-700">✓ Deleted {deleted} field rows. Row count is now zero.</p>}
      </section>
    </main>
  );
}

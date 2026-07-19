'use client';
import { useEffect, useState } from 'react';

interface CField { documentId: string; field: string; value: string | null }
interface ChecklistItem { doc_type: string; status: string; label: string; anchor?: string | null }
interface Trace { label: string; operation?: string; result: number | string; unit: string }
interface ComputeResult { submission?: { household_id: string; annualized_income: number; comparison: string; readiness_status: string; citations: { rule_id: string; source_locator: string; effective_date: string | null }[] }; review_reasons?: string[]; traces?: Trace[]; error?: string }

const SENSITIVE = new Set(['person_name', 'address']);
const ICON: Record<string, string> = { present: '✓', missing: '✕', expired: '⚠', unknown: '？' };

export default function PrepareClient() {
  const [fields, setFields] = useState<CField[]>([]);
  const [compute, setCompute] = useState<ComputeResult | null>(null);
  const [checklist, setChecklist] = useState<{ household_id: string | null; cutoff: string; items: ChecklistItem[] } | null>(null);
  const [exclude, setExclude] = useState<Set<string>>(new Set(['person_name', 'address'])); // sensitive default OFF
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
    const ink = rgb(0.07, 0.06, 0.05);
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
    if (included('checklist') && checklist) { line('Checklist', 13, bold); for (const it of checklist.items) line(`  ${ICON[it.status]} ${it.doc_type.replace(/_/g, ' ')} — ${it.label}`); }
    const bytes = await pdf.save();
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = 'realdoor-readiness-packet.pdf'; a.click(); URL.revokeObjectURL(url);
  }

  async function del() {
    const r = await (await fetch('/api/session', { method: 'DELETE' })).json();
    setDeleted(r.fields ?? 0); setFields([]); setCompute(null); setChecklist(null);
  }

  const SECTIONS = [['fields', 'Confirmed fields'], ['calc', 'Calculation'], ['result', 'Comparison'], ['citations', 'Citations'], ['checklist', 'Checklist']] as const;

  return (
    <main className="max-w-3xl mx-auto p-6">
      <h1 className="text-2xl font-bold tracking-tight">Prepare</h1>
      <p className="text-rule text-sm mt-1">Review the checklist, choose what to include, and download a renter-controlled packet. No send path exists — download only.</p>

      <section aria-label="Checklist" className="mt-6">
        <h2 className="text-xs uppercase tracking-widest text-rule mb-2">Checklist{checklist?.household_id ? ` · ${checklist.household_id}` : ''}</h2>
        {!checklist?.items?.length ? <p className="text-rule text-sm">Confirm fields in Profile first.</p> : (
          <ul className="space-y-1">
            {checklist.items.map((it) => (
              <li key={it.doc_type} className="flex items-center gap-2 text-sm">
                <span aria-hidden className={it.status === 'present' ? 'text-seal' : 'text-stamp'}>{ICON[it.status]}</span>
                <span>{it.doc_type.replace(/_/g, ' ')}</span>
                <span className="text-rule text-xs">— {it.label}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {compute?.submission && (
        <section aria-label="Packet" className="mt-6">
          <h2 className="text-xs uppercase tracking-widest text-rule mb-2">Include in packet</h2>
          <div className="flex flex-wrap gap-3">
            {SECTIONS.map(([k, label]) => (
              <label key={k} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={included(k)} onChange={() => toggle(k)} /> {label}</label>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 mt-2">
            {[...SENSITIVE].map((f) => fields.some((x) => x.field === f) && (
              <label key={f} className="flex items-center gap-1.5 text-sm text-stamp"><input type="checkbox" checked={included(f)} onChange={() => toggle(f)} /> include {f.replace('_', ' ')} (sensitive)</label>
            ))}
          </div>
          <button onClick={download} className="mt-4 bg-paper text-ink font-semibold px-4 py-2 rounded min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-seal">Download packet (PDF)</button>
        </section>
      )}

      <section aria-label="Delete" className="mt-10 border-t border-rule pt-6">
        <h2 className="text-xs uppercase tracking-widest text-rule mb-2">Delete session</h2>
        <p className="text-rule text-sm mb-2">Hard-deletes all fields and crypto-shreds the key. Irreversible.</p>
        <button onClick={del} className="bg-stamp text-paper font-semibold px-4 py-2 rounded min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-paper">Delete everything</button>
        {deleted !== null && <p role="alert" className="text-seal text-sm mt-2 font-mono">Deleted {deleted} field rows. Row count now zero.</p>}
      </section>
    </main>
  );
}

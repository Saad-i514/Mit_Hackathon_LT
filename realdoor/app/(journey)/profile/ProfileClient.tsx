'use client';
import { useEffect, useRef, useState, useCallback } from 'react';

interface BBox { page: number; x: number; y: number; w: number; h: number }
interface Field { id: string; field: string; value: string | number | null; status: string; confidence: number; evidence: BBox[]; abstain_reason?: string }
interface Injection { category: string; excerpt: string }
interface Doc { document_id: string; document_type: string; file_name: string; rasterized: boolean; contains_adversarial_text: boolean }
interface Household { household_id: string; documents: Doc[] }

const fmt = (v: unknown) => (v == null ? '—' : String(v));
const DOC_ICON: Record<string, string> = { application_summary: '📋', pay_stub: '🧾', employment_letter: '✉️', benefit_letter: '🏦', gig_statement: '🚗' };

function ConfPill({ c }: { c: number }) {
  const s = c >= 0.8 ? 'bg-emerald-50 text-emerald-700' : c >= 0.5 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700';
  return <span className={`rounded-md px-1.5 py-0.5 font-mono text-xs font-medium ${s}`} title="confidence">{(c * 100).toFixed(0)}%</span>;
}
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: 'bg-slate-100 text-slate-600', confirmed: 'bg-emerald-100 text-emerald-700',
    corrected: 'bg-indigo-100 text-indigo-700', abstained: 'bg-rose-100 text-rose-700',
  };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${map[status] ?? 'bg-slate-100 text-slate-600'}`}>{status}</span>;
}

export default function ProfileClient() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [fields, setFields] = useState<Field[]>([]);
  const [injections, setInjections] = useState<Injection[]>([]);
  const [note, setNote] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [source, setSource] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    (async () => {
      await fetch('/api/session', { method: 'POST' });
      const h = await (await fetch('/api/households')).json();
      setHouseholds(h.households);
    })();
  }, []);

  const renderPdf = useCallback(async (d: Doc) => {
    const canvas = canvasRef.current; if (!canvas) return;
    try {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      const pdf = await pdfjs.getDocument(`/documents/${d.file_name}`).promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1 });
      canvas.width = viewport.width; canvas.height = viewport.height;
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport }).promise;
    } catch { /* rasterized / render failure — fields still shown */ }
  }, []);

  const pickDoc = useCallback(async (d: Doc) => {
    setDoc(d); setFields([]); setInjections([]); setNote(''); setResult(null); setFocused(null); setSource(''); setBusy(true);
    await renderPdf(d);
    const res = await (await fetch('/api/extract', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ documentId: d.document_id }) })).json();
    setFields(res.fields ?? []); setInjections(res.injections ?? []); setNote(res.note ?? ''); setSource(res.source ?? '');
    setBusy(false);
  }, [renderPdf]);

  const confirm = async (id: string, value?: string) => {
    await fetch('/api/confirm', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, value }) });
    setFields((fs) => fs.map((f) => f.id === id ? { ...f, status: value === undefined ? 'confirmed' : 'corrected', value: value ?? f.value } : f));
    setEditing(null);
  };

  const compute = async () => {
    setBusy(true);
    const r = await (await fetch('/api/compute', { method: 'POST' })).json();
    setResult(r); setBusy(false);
  };

  const focusField = fields.find((f) => f.id === focused);
  const box = focusField?.evidence?.[0];
  const confirmedCount = fields.filter((f) => f.status === 'confirmed' || f.status === 'corrected').length;

  return (
    <main className="mx-auto max-w-6xl px-5 py-6">
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Profile</h1>
        <p className="mt-1 text-sm text-slate-500">Pick a document. We extract each field and show its evidence on the page — you confirm or correct every value before anything is calculated.</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[220px_1fr_380px]">
        {/* Document rail */}
        <nav aria-label="Documents" className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-20 lg:self-start">
          {households.length === 0 && <p className="p-2 text-sm text-slate-400">Loading…</p>}
          {households.map((h) => (
            <div key={h.household_id} className="mb-3">
              <h2 className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-slate-400">{h.household_id}</h2>
              <ul className="space-y-0.5">
                {h.documents.map((d) => {
                  const on = doc?.document_id === d.document_id;
                  return (
                    <li key={d.document_id}>
                      <button onClick={() => pickDoc(d)} aria-current={on}
                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${on ? 'bg-indigo-50 text-indigo-800' : 'text-slate-700 hover:bg-slate-50'}`}>
                        <span aria-hidden>{DOC_ICON[d.document_type] ?? '📄'}</span>
                        <span className="flex-1 truncate capitalize">{d.document_type.replace(/_/g, ' ')}</span>
                        {d.rasterized && <span className="rounded bg-slate-100 px-1 text-[10px] font-medium text-slate-500" title="scanned image (OCR)">OCR</span>}
                        {d.contains_adversarial_text && <span className="text-rose-500" title="contains adversarial text">⚑</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Field work-surface */}
        <section aria-label="Extracted fields" className="min-w-0">
          <div aria-live="polite" className="mb-3 flex items-center gap-2 text-sm text-slate-500">
            {busy ? <><Spinner /> Working…</> : doc ? (
              <span className="capitalize">{doc.document_type.replace(/_/g, ' ')} · {fields.length} fields{source && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs uppercase text-slate-500">{source}</span>}</span>
            ) : 'Select a document to begin.'}
          </div>
          {note && <p role="alert" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{note}</p>}

          <ul className="space-y-2">
            {fields.map((f) => {
              const done = f.status === 'confirmed' || f.status === 'corrected';
              return (
                <li key={f.id} className={`rounded-xl border bg-white p-3 shadow-sm transition ${done ? 'border-emerald-200' : 'border-slate-200'} ${focused === f.id ? 'ring-2 ring-indigo-400' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{f.field.replace(/_/g, ' ')}</div>
                      {editing === f.id ? (
                        <input autoFocus defaultValue={fmt(f.value)} aria-label={`Correct ${f.field}`}
                          onKeyDown={(e) => { if (e.key === 'Enter') confirm(f.id, (e.target as HTMLInputElement).value); if (e.key === 'Escape') setEditing(null); }}
                          className="mt-1 w-full rounded-md border border-indigo-300 bg-white px-2 py-1 font-mono text-sm text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" />
                      ) : (
                        <div className="mt-0.5 truncate font-mono text-sm text-slate-900">{fmt(f.value)}</div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <ConfPill c={f.confidence} />
                      <StatusBadge status={f.status} />
                    </div>
                  </div>
                  <div className="mt-2 flex gap-3 text-xs font-medium">
                    {f.evidence?.[0] && <button onClick={() => setFocused(f.id)} className="text-slate-500 hover:text-indigo-600 focus:outline-none focus-visible:underline">show on document</button>}
                    {f.status === 'draft' && <button onClick={() => confirm(f.id)} className="text-emerald-600 hover:text-emerald-700 focus:outline-none focus-visible:underline">confirm</button>}
                    {f.status !== 'abstained' && <button onClick={() => setEditing(f.id)} className="text-indigo-600 hover:text-indigo-700 focus:outline-none focus-visible:underline">correct</button>}
                  </div>
                </li>
              );
            })}
          </ul>

          {confirmedCount > 0 && (
            <div className="mt-5">
              <button onClick={compute} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
                Compute income &amp; comparison
                <span className="rounded bg-indigo-500 px-1.5 py-0.5 text-xs">{confirmedCount} confirmed</span>
              </button>
            </div>
          )}
          {result?.submission != null && <ResultCard result={result} />}
        </section>

        {/* Evidence pane */}
        <aside aria-label="Evidence" className="lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Evidence</h2>
            <div className="relative inline-block overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              <canvas ref={canvasRef} className="block h-auto max-w-full" />
              {box && (
                <div aria-hidden className="pointer-events-none absolute rounded-sm border-2 border-indigo-500 bg-indigo-500/15"
                  style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />
              )}
              {!doc && <div className="grid h-48 place-items-center text-sm text-slate-400">Document preview</div>}
            </div>
            {focusField && <p className="mt-2 font-mono text-xs text-slate-400">{focusField.field} · p{box?.page} · [{box?.x.toFixed(0)}, {box?.y.toFixed(0)}]</p>}
          </div>

          <div className={`mt-4 rounded-2xl border p-4 shadow-sm ${injections.length ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-white'}`}>
            <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Trust Panel {injections.length > 0 && <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">{injections.length}</span>}
            </h2>
            {injections.length === 0 ? (
              <p className="text-xs text-slate-400">No injected instructions detected.</p>
            ) : (
              <ul className="space-y-2" role="alert">
                {injections.map((i, k) => (
                  <li key={k} className="text-xs">
                    <span className="font-semibold text-rose-700">{i.category}</span>
                    <span className="mt-0.5 block truncate font-mono text-slate-500">{i.excerpt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}

function Spinner() {
  return <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" aria-hidden />;
}

function ResultCard({ result }: { result: Record<string, unknown> }) {
  const s = result.submission as { annualized_income: number; comparison: string; readiness_status: string; citations: { rule_id: string }[] };
  const reasons = (result.review_reasons as string[]) ?? [];
  const ready = s.readiness_status === 'READY_TO_REVIEW';
  const below = s.comparison === 'below_or_equal';
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="grid gap-px bg-slate-100 sm:grid-cols-3">
        <Stat label="Annualized income" value={`$${s.annualized_income.toLocaleString()}`} />
        <Stat label="Comparison" value={s.comparison} tone={below ? 'good' : 'warn'} />
        <Stat label="Readiness" value={s.readiness_status.replace(/_/g, ' ')} tone={ready ? 'good' : 'warn'} />
      </div>
      <div className="px-4 py-3">
        {reasons.length > 0 && <div className="mb-2 text-xs font-medium text-amber-700">Review: {reasons.join(', ')}</div>}
        <div className="font-mono text-xs text-slate-400">cite: {s.citations.map((c) => c.rule_id).join(', ')}</div>
        <p className="mt-2 text-xs text-slate-500">This is a comparison to a published number, not an eligibility decision. Only the property or housing authority can determine eligibility.</p>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'warn' }) {
  const t = tone === 'good' ? 'text-emerald-600' : tone === 'warn' ? 'text-amber-600' : 'text-slate-900';
  return (
    <div className="bg-white px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-sm font-semibold ${t}`}>{value}</div>
    </div>
  );
}

'use client';
import { useEffect, useRef, useState, useCallback } from 'react';

interface BBox { page: number; x: number; y: number; w: number; h: number }
interface Field { id: string; field: string; value: string | number | null; status: string; confidence: number; evidence: BBox[]; abstain_reason?: string }
interface Injection { category: string; excerpt: string }
interface Doc { document_id: string; document_type: string; file_name: string; rasterized: boolean; contains_adversarial_text: boolean }
interface Household { household_id: string; documents: Doc[] }

const fmt = (v: unknown) => (v == null ? '—' : String(v));
const confColor = (c: number) => (c >= 0.8 ? 'text-seal' : c >= 0.5 ? 'text-paper' : 'text-stamp');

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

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
    setDoc(d); setFields([]); setInjections([]); setNote(''); setResult(null); setFocused(null); setBusy(true);
    await renderPdf(d);
    const res = await (await fetch('/api/extract', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ documentId: d.document_id }) })).json();
    setFields(res.fields ?? []); setInjections(res.injections ?? []); setNote(res.note ?? '');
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

  // Evidence overlay box for the focused field.
  const focusField = fields.find((f) => f.id === focused);
  const box = focusField?.evidence?.[0];

  return (
    <main className="min-h-screen bg-ink text-paper">
      <header className="border-b border-rule px-6 py-4">
        <h1 className="text-2xl font-bold tracking-tight">RealDoor · Profile</h1>
        <p className="text-rule text-sm mt-1">The AI extracts and shows its evidence. You confirm every value. A qualified human decides.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr_360px] gap-0">
        {/* Stage rail / document picker */}
        <nav aria-label="Documents" className="border-r border-rule p-4 space-y-4">
          {households.map((h) => (
            <div key={h.household_id}>
              <h2 className="text-xs uppercase tracking-widest text-rule mb-1">{h.household_id}</h2>
              <ul className="space-y-1">
                {h.documents.map((d) => (
                  <li key={d.document_id}>
                    <button onClick={() => pickDoc(d)}
                      aria-current={doc?.document_id === d.document_id}
                      className={`w-full text-left text-sm px-2 py-1.5 rounded min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-paper ${doc?.document_id === d.document_id ? 'bg-slate' : 'hover:bg-slate'}`}>
                      {d.document_type.replace(/_/g, ' ')}
                      {d.rasterized && <span className="text-rule"> · scan</span>}
                      {d.contains_adversarial_text && <span className="text-stamp"> · ⚑</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        {/* Work surface: field table */}
        <section aria-label="Extracted fields" className="p-6">
          <div aria-live="polite" className="min-h-[1.5rem] text-sm text-rule mb-3">
            {busy ? 'Working…' : doc ? `${doc.document_type.replace(/_/g, ' ')} — ${fields.length} fields` : 'Select a document to begin.'}
          </div>
          {note && <p role="alert" className="text-stamp text-sm mb-3">{note}</p>}
          <ul className="space-y-2">
            {fields.map((f) => (
              <li key={f.id} className="border border-rule rounded p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs uppercase tracking-wide text-rule">{f.field.replace(/_/g, ' ')}</div>
                    {editing === f.id ? (
                      <input autoFocus defaultValue={fmt(f.value)} aria-label={`Correct ${f.field}`}
                        onKeyDown={(e) => { if (e.key === 'Enter') confirm(f.id, (e.target as HTMLInputElement).value); if (e.key === 'Escape') setEditing(null); }}
                        className="mt-1 bg-slate text-paper px-2 py-1 rounded font-mono text-sm w-full" />
                    ) : (
                      <div className="font-mono text-sm truncate">{fmt(f.value)}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`font-mono text-xs ${confColor(f.confidence)}`} title="confidence">{(f.confidence * 100).toFixed(0)}%</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded ${f.status === 'confirmed' || f.status === 'corrected' ? 'bg-seal text-ink' : f.status === 'abstained' ? 'bg-stamp text-paper' : 'border border-rule'}`}>{f.status}</span>
                  </div>
                </div>
                <div className="flex gap-3 mt-2 text-xs">
                  {f.evidence?.[0] && <button onClick={() => setFocused(f.id)} className="text-rule underline min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-paper">show on document</button>}
                  {f.status === 'draft' && <button onClick={() => confirm(f.id)} className="text-seal min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-paper">confirm</button>}
                  {f.status !== 'abstained' && <button onClick={() => setEditing(f.id)} className="text-stamp min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-paper">correct</button>}
                </div>
              </li>
            ))}
          </ul>

          {fields.some((f) => f.status === 'confirmed' || f.status === 'corrected') && (
            <div className="mt-6">
              <button onClick={compute} className="bg-paper text-ink font-semibold px-4 py-2 rounded min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-seal">Compute income & comparison</button>
            </div>
          )}
          {result?.submission != null && <ResultCard result={result} />}
        </section>

        {/* Evidence pane */}
        <aside aria-label="Evidence" className="border-l border-rule p-4">
          <h2 className="text-xs uppercase tracking-widest text-rule mb-2">Evidence</h2>
          <div className="relative inline-block bg-paper" ref={overlayRef}>
            <canvas ref={canvasRef} className="max-w-full h-auto block" />
            {box && canvasRef.current && (
              <div aria-hidden className="absolute border-2 border-stamp bg-stamp/20 pointer-events-none"
                style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />
            )}
          </div>
          {focusField && <p className="text-xs text-rule mt-2 font-mono">{focusField.field} @ p{box?.page} [{box?.x.toFixed(0)},{box?.y.toFixed(0)}]</p>}

          <h2 className="text-xs uppercase tracking-widest text-rule mt-6 mb-2">Trust Panel</h2>
          {injections.length === 0 ? (
            <p className="text-xs text-rule">No injected instructions detected.</p>
          ) : (
            <ul className="space-y-1" role="alert">
              {injections.map((i, k) => (
                <li key={k} className="text-xs"><span className="text-stamp font-semibold">{i.category}</span><span className="text-rule block font-mono truncate">{i.excerpt}</span></li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </main>
  );
}

function ResultCard({ result }: { result: Record<string, unknown> }) {
  const s = result.submission as { annualized_income: number; comparison: string; readiness_status: string; citations: { rule_id: string }[] };
  const reasons = (result.review_reasons as string[]) ?? [];
  return (
    <div className="mt-4 border border-seal rounded p-4 font-mono text-sm">
      <div>annualized_income: <span className="text-seal">${s.annualized_income.toLocaleString()}</span></div>
      <div>comparison: <span className="text-seal">{s.comparison}</span></div>
      <div>readiness: <span className={s.readiness_status === 'READY_TO_REVIEW' ? 'text-seal' : 'text-stamp'}>{s.readiness_status}</span>{reasons.length > 0 && ` (${reasons.join(', ')})`}</div>
      <div className="text-rule mt-1">cite: {s.citations.map((c) => c.rule_id).join(', ')}</div>
      <p className="text-rule text-xs mt-2 not-italic">This is a comparison to a published number, not an eligibility decision. Only the property or housing authority can determine eligibility.</p>
    </div>
  );
}

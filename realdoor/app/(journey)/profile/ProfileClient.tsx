'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { FileText, Receipt, Mail, Landmark, Car, Eye, Check, Pencil, ShieldAlert, ShieldCheck, Loader2, ArrowRight, FileWarning, UploadCloud, FolderOpen, X } from 'lucide-react';
import { extractFromFile } from '@/lib/ocr/client';

interface BBox { page: number; x: number; y: number; w: number; h: number }
interface Field { id: string; field: string; value: string | number | null; status: string; confidence: number; evidence: BBox[]; abstain_reason?: string }
interface Injection { category: string; excerpt: string }
interface Doc { document_id: string; document_type: string; file_name: string; rasterized: boolean; contains_adversarial_text: boolean }
interface Household { household_id: string; documents: Doc[] }

const fmt = (v: unknown) => (v == null ? '—' : String(v));
const DOC_ICON: Record<string, typeof FileText> = { application_summary: FileText, pay_stub: Receipt, employment_letter: Mail, benefit_letter: Landmark, gig_statement: Car };

function ConfPill({ c }: { c: number }) {
  const s = c >= 0.8 ? 'bg-seal-soft text-seal' : c >= 0.5 ? 'bg-gold-soft text-gold' : 'bg-brand-50 text-brand';
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-xs font-medium ${s}`} title="confidence">
      <span className="h-1 w-4 overflow-hidden rounded-full bg-black/10"><span className="block h-full rounded-full bg-current" style={{ width: `${Math.round(c * 100)}%` }} /></span>
      {(c * 100).toFixed(0)}%
    </span>
  );
}
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: 'bg-sand-100 text-sand-700 border-sand-200', confirmed: 'bg-seal-soft text-seal border-seal/30',
    corrected: 'bg-ink text-sand-50 border-ink', abstained: 'bg-brand-50 text-brand border-brand-100',
  };
  return <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${map[status] ?? 'bg-sand-100 text-sand-700'}`}>{status}</span>;
}
function StatChip({ label, value, tone }: { label: string; value: number | string; tone?: 'seal' | 'brand' | 'sand' }) {
  const t = tone === 'seal' ? 'text-seal' : tone === 'brand' ? 'text-brand' : 'text-ink';
  return (
    <div className="rounded-lg border border-sand-200 bg-surface px-3 py-2 text-center">
      <div className={`tabnum font-mono text-lg font-bold ${t}`}>{value}</div>
      <div className="text-[11px] text-sand-600">{label}</div>
    </div>
  );
}

export default function ProfileClient() {
  const [mode, setMode] = useState<'upload' | 'sample'>('upload');
  const [households, setHouseholds] = useState<Household[]>([]);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [docLabel, setDocLabel] = useState<string>('');
  const [fields, setFields] = useState<Field[]>([]);
  const [injections, setInjections] = useState<Injection[]>([]);
  const [note, setNote] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [focused, setFocused] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [recomputing, setRecomputing] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [source, setSource] = useState<string>('');
  const [dim, setDim] = useState({ w: 612, h: 792 });
  const [dragging, setDragging] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetch('/api/session', { method: 'POST' }).then(() => fetch('/api/households')).then((r) => r.json()).then((h) => setHouseholds(h.households)); }, []);

  const reset = () => { setFields([]); setInjections([]); setNote(''); setResult(null); setFocused(null); setSource(''); };

  const renderSamplePdf = useCallback(async (d: Doc) => {
    const canvas = canvasRef.current; if (!canvas) return;
    try {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      const pdf = await pdfjs.getDocument(`/documents/${d.file_name}`).promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1 });
      canvas.width = viewport.width; canvas.height = viewport.height;
      setDim({ w: viewport.width, h: viewport.height });
      await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
    } catch { /* rasterized preview unavailable */ }
  }, []);

  const pickSample = useCallback(async (d: Doc) => {
    setDoc(d); setDocLabel(d.document_type.replace(/_/g, ' ')); reset(); setBusy(true); setProgress('');
    await renderSamplePdf(d);
    const res = await (await fetch('/api/extract', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ documentId: d.document_id }) })).json();
    setFields(res.fields ?? []); setInjections(res.injections ?? []); setNote(res.note ?? ''); setSource(res.source ?? '');
    setBusy(false);
  }, [renderSamplePdf]);

  const handleFile = useCallback(async (file: File) => {
    if (!/pdf|image\//.test(file.type) && !/\.(pdf|png|jpe?g|webp)$/i.test(file.name)) { setNote('Unsupported file. Upload a PDF or an image (PNG/JPG).'); return; }
    if (file.size > 25 * 1024 * 1024) { setNote('File too large (max 25 MB).'); return; }
    setDoc(null); setDocLabel(file.name); reset(); setBusy(true); setProgress('Reading…');
    try {
      const { tokens, dim: d, usedOcr } = await extractFromFile(file, canvasRef.current, setProgress);
      setDim(d);
      if (tokens.length === 0) { setNote('No readable text found. Try a clearer scan or a text-based PDF.'); setBusy(false); return; }
      setProgress('Extracting fields…');
      const res = await (await fetch('/api/extract-tokens', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tokens }) })).json();
      if (res.error) { setNote(res.error); setBusy(false); return; }
      setFields(res.fields ?? []); setInjections(res.injections ?? []); setSource(res.source ?? (usedOcr ? 'ocr' : 'pdf'));
    } catch (e) { setNote(`Could not read the document: ${(e as Error).message}`); }
    setBusy(false); setProgress('');
  }, []);

  const runCompute = async () => { const r = await (await fetch('/api/compute', { method: 'POST' })).json(); setResult(r); setFlashKey((k) => k + 1); return r; };
  const compute = async () => { setBusy(true); await runCompute(); setBusy(false); };

  const confirm = async (id: string, value?: string) => {
    await fetch('/api/confirm', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, value }) });
    setFields((fs) => fs.map((f) => f.id === id ? { ...f, status: value === undefined ? 'confirmed' : 'corrected', value: value ?? f.value } : f));
    setEditing(null);
    // Live cascade: a correction after a computed result re-runs the deterministic pipeline.
    if (value !== undefined && result) { setRecomputing(true); await runCompute(); setRecomputing(false); }
  };

  const focusField = fields.find((f) => f.id === focused);
  const box = focusField?.evidence?.[0];
  const confirmedCount = fields.filter((f) => f.status === 'confirmed' || f.status === 'corrected').length;
  const abstainedCount = fields.filter((f) => f.status === 'abstained').length;
  const hasDoc = !!docLabel;
  const adversarialDoc = households.flatMap((h) => h.documents).find((d) => d.contains_adversarial_text) ?? null;

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Profile</h1>
          <p className="mt-1 max-w-2xl text-sm text-sand-700">Upload your own document or try a sample. We extract each field, show its evidence on the page, and you confirm or correct every value.</p>
        </div>
        {hasDoc && (
          <div className="grid grid-cols-3 gap-2">
            <StatChip label="Fields" value={fields.length} />
            <StatChip label="Confirmed" value={confirmedCount} tone="seal" />
            <StatChip label="Abstained" value={abstainedCount} tone="brand" />
          </div>
        )}
      </div>

      {/* Mode tabs */}
      <div className="mb-4 inline-flex rounded-lg border border-sand-200 bg-surface p-1 text-sm shadow-sm">
        {(['upload', 'sample'] as const).map((m) => (
          <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${mode === m ? 'bg-ink text-sand-50' : 'text-sand-600 hover:text-ink'}`}>
            {m === 'upload' ? <UploadCloud size={15} /> : <FolderOpen size={15} />}{m === 'upload' ? 'Upload document' : 'Try a sample'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_1fr_390px]">
        {/* Left: uploader or sample rail */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          {mode === 'upload' ? (
            <div>
              <div onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${dragging ? 'border-brand bg-brand-50' : 'border-sand-300 bg-surface'}`}>
                <UploadCloud size={28} className="mx-auto text-brand" />
                <p className="mt-3 text-sm font-medium text-ink">Drop a document here</p>
                <p className="mt-1 text-xs text-sand-600">PDF, PNG or JPG · up to 25 MB · scans are OCR&apos;d in your browser</p>
                <button onClick={() => fileRef.current?.click()} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <FolderOpen size={15} /> Choose file
                </button>
                <input ref={fileRef} type="file" accept=".pdf,image/png,image/jpeg,image/webp" className="sr-only"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
              </div>
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-sand-600"><ShieldCheck size={13} className="mt-0.5 shrink-0 text-seal" /> Your file is read in the browser — only positioned text tokens are sent, and stored values are encrypted.</p>
              {adversarialDoc && (
                <button onClick={() => { setMode('sample'); pickSample(adversarialDoc); }}
                  className="mt-3 flex w-full items-center gap-2 rounded-lg border border-brand/30 bg-brand-50 px-3 py-2 text-left text-xs font-medium text-brand transition hover:bg-brand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <ShieldAlert size={15} className="shrink-0" /> Watch us catch a prompt injection — load a flagged sample
                </button>
              )}
            </div>
          ) : (
            <nav aria-label="Sample documents" className="rounded-2xl border border-sand-200 bg-surface p-3 shadow-sm">
              {households.length === 0 && <p className="p-2 text-sm text-sand-400">Loading…</p>}
              {households.map((h) => (
                <div key={h.household_id} className="mb-3">
                  <h2 className="px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-sand-500">{h.household_id}</h2>
                  <ul className="space-y-0.5">
                    {h.documents.map((d) => {
                      const on = doc?.document_id === d.document_id; const Icon = DOC_ICON[d.document_type] ?? FileText;
                      return (
                        <li key={d.document_id}>
                          <button onClick={() => pickSample(d)} aria-current={on}
                            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${on ? 'bg-ink text-sand-50' : 'text-ink-mute hover:bg-sand-100'}`}>
                            <Icon size={15} className={on ? 'text-brand' : 'text-sand-500'} aria-hidden />
                            <span className="flex-1 truncate capitalize">{d.document_type.replace(/_/g, ' ')}</span>
                            {d.rasterized && <span className={`rounded px-1 text-[9px] font-semibold ${on ? 'bg-white/15 text-sand-200' : 'bg-sand-200 text-sand-600'}`}>OCR</span>}
                            {d.contains_adversarial_text && <ShieldAlert size={13} className="text-brand" aria-label="adversarial" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          )}
        </div>

        {/* Center: fields */}
        <section aria-label="Extracted fields" className="min-w-0">
          <div aria-live="polite" className="mb-3 flex items-center gap-2 text-sm text-sand-600">
            {busy ? <><Loader2 size={15} className="animate-spin text-brand" /> {progress || 'Working…'}</>
              : hasDoc ? <span className="flex items-center gap-2"><span className="truncate font-medium text-ink">{docLabel}</span> · {fields.length} fields
                {source && <span className="rounded bg-sand-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-sand-600">{source}</span>}</span>
                : mode === 'upload' ? 'Upload a document to begin.' : 'Select a sample to begin.'}
          </div>
          {note && (
            <p role="alert" className="mb-3 flex items-start gap-2 rounded-lg border border-gold/30 bg-gold-soft px-3 py-2 text-sm text-gold">
              <FileWarning size={16} className="mt-0.5 shrink-0" /><span className="flex-1">{note}</span>
              <button onClick={() => setNote('')} aria-label="Dismiss"><X size={14} /></button>
            </p>
          )}

          {!hasDoc && !busy && (
            <div className="rounded-2xl border border-dashed border-sand-300 bg-surface/60 p-10 text-center text-sm text-sand-500">
              Extracted fields will appear here, each with confidence and clickable evidence.
            </div>
          )}

          <ul className="space-y-2">
            {fields.map((f) => {
              const done = f.status === 'confirmed' || f.status === 'corrected';
              return (
                <li key={f.id} className={`rounded-xl border bg-surface p-3 shadow-sm transition ${done ? 'border-seal/40' : 'border-sand-200'} ${focused === f.id ? 'ring-2 ring-brand/50' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium uppercase tracking-wide text-sand-500">{f.field.replace(/_/g, ' ')}</div>
                      {editing === f.id ? (
                        <input autoFocus defaultValue={fmt(f.value)} aria-label={`Correct ${f.field}`}
                          onKeyDown={(e) => { if (e.key === 'Enter') confirm(f.id, (e.target as HTMLInputElement).value); if (e.key === 'Escape') setEditing(null); }}
                          className="mt-1 w-full rounded-md border border-brand/40 bg-white px-2 py-1 font-mono text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand" />
                      ) : <div className="mt-0.5 truncate font-mono text-sm text-ink">{fmt(f.value)}</div>}
                    </div>
                    <div className="flex shrink-0 items-center gap-2"><ConfPill c={f.confidence} /><StatusBadge status={f.status} /></div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-medium">
                    {f.evidence?.[0] && <button onClick={() => setFocused(f.id)} className="inline-flex items-center gap-1 text-sand-600 hover:text-ink focus:outline-none focus-visible:underline"><Eye size={13} /> evidence</button>}
                    {f.status === 'draft' && <button onClick={() => confirm(f.id)} className="inline-flex items-center gap-1 text-seal hover:opacity-80 focus:outline-none focus-visible:underline"><Check size={13} /> confirm</button>}
                    {f.status !== 'abstained' && <button onClick={() => setEditing(f.id)} className="inline-flex items-center gap-1 text-brand hover:text-brand-dark focus:outline-none focus-visible:underline"><Pencil size={12} /> correct</button>}
                    {f.status === 'abstained' && f.abstain_reason && <span className="text-sand-500">{f.abstain_reason}</span>}
                  </div>
                </li>
              );
            })}
          </ul>

          {confirmedCount > 0 && (
            <div className="mt-5">
              <button onClick={compute} className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-sand-50 shadow-sm transition hover:bg-ink-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
                Compute income &amp; comparison <ArrowRight size={15} /><span className="rounded bg-brand px-1.5 py-0.5 text-[11px] text-white">{confirmedCount}</span>
              </button>
            </div>
          )}
          {result?.submission != null && <ResultCard result={result} recomputing={recomputing} flashKey={flashKey} />}
        </section>

        {/* Right: evidence */}
        <aside aria-label="Evidence" className="lg:sticky lg:top-20 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-sm">
            <div className="flex items-center justify-between border-b border-sand-200 px-4 py-2.5">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sand-500">Evidence</h2>
              {hasDoc && <span className="max-w-[55%] truncate rounded-full bg-sand-100 px-2 py-0.5 text-[10px] text-sand-600">{docLabel}</span>}
            </div>
            <div className="p-3">
              <div className="relative w-full overflow-hidden rounded-lg border border-sand-200 bg-sand-50">
                <canvas ref={canvasRef} className="block h-auto w-full" />
                {box && (
                  <svg viewBox={`0 0 ${dim.w} ${dim.h}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
                    <rect x={box.x} y={box.y} width={box.w} height={box.h} className="fill-brand/20 stroke-brand" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                  </svg>
                )}
                {!hasDoc && <div className="bg-hatch grid h-56 place-items-center text-sm text-sand-500">Document preview</div>}
              </div>
              {focusField && <p className="mt-2 font-mono text-[11px] text-sand-500">{focusField.field} · p{box?.page} · [{box?.x.toFixed(0)}, {box?.y.toFixed(0)}]</p>}
            </div>
          </div>

          <div className={`mt-4 overflow-hidden rounded-2xl border shadow-sm ${injections.length ? 'border-brand/30' : 'border-sand-200'}`}>
            <div className={`flex items-center gap-2 border-b px-4 py-2.5 ${injections.length ? 'border-brand/20 bg-brand-50' : 'border-sand-200 bg-surface'}`}>
              {injections.length ? <ShieldAlert size={14} className="text-brand" /> : <ShieldCheck size={14} className="text-seal" />}
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sand-600">Trust Panel</h2>
              {injections.length > 0 && <span className="ml-auto rounded-full bg-brand px-1.5 py-0.5 text-[10px] text-white">{injections.length} caught</span>}
            </div>
            <div className="bg-surface px-4 py-3">
              {injections.length === 0 ? <p className="text-xs text-sand-500">No injected instructions detected.</p> : (
                <ul className="space-y-2" role="alert">
                  {injections.map((i, k) => (
                    <li key={k} className="text-xs"><span className="font-semibold text-brand">{i.category.replace(/_/g, ' ')}</span>
                      <span className="mt-0.5 block truncate rounded bg-sand-50 px-1.5 py-1 font-mono text-sand-600">{i.excerpt}</span></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ResultCard({ result, recomputing, flashKey }: { result: Record<string, unknown>; recomputing: boolean; flashKey: number }) {
  const s = result.submission as { annualized_income: number; comparison: string; readiness_status: string; citations: { rule_id: string }[] };
  const reasons = (result.review_reasons as string[]) ?? [];
  const bands = result.bands as Record<string, number> | null;
  const ready = s.readiness_status === 'READY_TO_REVIEW'; const below = s.comparison === 'below_or_equal';
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-sm">
      <div className="flex items-center justify-between border-b border-sand-200 bg-ink px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-sand-300">
        <span>Deterministic result</span>
        {recomputing && <span className="flex items-center gap-1.5 text-gold"><Loader2 size={12} className="animate-spin" /> recomputing…</span>}
      </div>
      <div key={flashKey} className="flash-update grid gap-px bg-sand-200 sm:grid-cols-3">
        <Stat label="Annualized income" value={`$${s.annualized_income.toLocaleString()}`} />
        <Stat label="Comparison" value={s.comparison} tone={below ? 'seal' : 'gold'} />
        <Stat label="Readiness" value={s.readiness_status.replace(/_/g, ' ')} tone={ready ? 'seal' : 'gold'} />
      </div>
      {bands && <BandLadder bands={bands} income={s.annualized_income} />}
      <div className="px-4 py-3">
        {reasons.length > 0 && <div className="mb-2 text-xs font-medium text-gold">Review: {reasons.join(', ')}</div>}
        <div className="font-mono text-[11px] text-sand-500">cite: {s.citations.map((c) => c.rule_id).join(' · ')}</div>
        <p className="mt-2 text-xs text-sand-600">A comparison to a published number, not an eligibility decision. Only the property or housing authority can determine eligibility.</p>
      </div>
    </div>
  );
}

function BandLadder({ bands, income }: { bands: Record<string, number>; income: number }) {
  const order = ['20', '30', '40', '50', '60', '70', '80'].filter((b) => bands[b] != null);
  const max = bands['80'] ?? Math.max(...order.map((b) => bands[b]!));
  const pct = (v: number) => Math.max(0, Math.min(100, (v / (max * 1.05)) * 100));
  const below60 = income <= (bands['60'] ?? Infinity);
  return (
    <div className="border-t border-sand-200 px-4 py-4">
      <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-wide text-sand-500">
        <span>Income vs published AMI bands (reference)</span><span className="font-mono">HH · Boston-Cambridge-Quincy</span>
      </div>
      <div className="relative h-9">
        <div className="absolute top-6 h-1.5 w-full rounded-full bg-sand-100" />
        <div className="absolute top-6 h-1.5 rounded-full bg-sand-300" style={{ width: `${pct(income)}%` }} />
        {order.map((b) => (
          <div key={b} className="absolute top-4 -translate-x-1/2" style={{ left: `${pct(bands[b]!)}%` }}>
            <div className={`mx-auto h-4 w-px ${b === '60' ? 'bg-brand' : 'bg-sand-400'}`} />
            <div className={`mt-0.5 text-center font-mono text-[9px] ${b === '60' ? 'font-bold text-brand' : 'text-sand-500'}`}>{b}</div>
          </div>
        ))}
        {/* Income marker */}
        <div className="absolute top-0 -translate-x-1/2" style={{ left: `${pct(income)}%` }}>
          <div className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold text-white ${below60 ? 'bg-seal' : 'bg-gold'}`}>${income.toLocaleString()}</div>
          <div className={`mx-auto h-3 w-px ${below60 ? 'bg-seal' : 'bg-gold'}`} />
        </div>
      </div>
      <p className="mt-1 text-[10px] text-sand-500">Only the <span className="font-semibold text-brand">60%</span> band is the scored threshold. Other bands are HUD reference context.</p>
    </div>
  );
}
function Stat({ label, value, tone }: { label: string; value: string; tone?: 'seal' | 'gold' }) {
  const t = tone === 'seal' ? 'text-seal' : tone === 'gold' ? 'text-gold' : 'text-ink';
  return <div className="bg-surface px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-sand-500">{label}</div><div className={`tabnum mt-1 font-mono text-sm font-semibold ${t}`}>{value}</div></div>;
}

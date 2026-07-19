'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { FileText, Receipt, Mail, Landmark, Car, Eye, Check, Pencil, ShieldAlert, ShieldCheck, Loader2, ArrowRight, FileWarning, UploadCloud, FolderOpen, X, FileStack, MessageSquareText, Camera } from 'lucide-react';
import { extractFromFile, renderFileFirstPage } from '@/lib/ocr/client';
import Term from '../Term';
import CameraCapture from '../CameraCapture';
import ProvenanceThread from '../ProvenanceThread';
import { toast } from '@/lib/toast';

interface BBox { page: number; x: number; y: number; w: number; h: number }
interface Field { id: string; field: string; value: string | number | null; status: string; confidence: number; evidence: BBox[]; abstain_reason?: string }
interface Injection { category: string; excerpt: string }
interface Doc { document_id: string; document_type: string; file_name: string; rasterized: boolean; contains_adversarial_text: boolean }
interface Household { household_id: string; documents: Doc[] }
interface DocEntry { id: string; label: string; docType: string; source: string; fields: Field[]; injections: Injection[]; kind: 'sample' | 'upload'; fileName?: string; file?: File }

const fmt = (v: unknown) => (v == null ? '—' : String(v));
const DOC_ICON: Record<string, typeof FileText> = { application_summary: FileText, pay_stub: Receipt, employment_letter: Mail, benefit_letter: Landmark, gig_statement: Car };

export default function ProfileClient() {
  const [mode, setMode] = useState<'upload' | 'sample'>('upload');
  const [households, setHouseholds] = useState<Household[]>([]);
  const [docs, setDocs] = useState<DocEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [note, setNote] = useState('');
  const [focused, setFocused] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [recomputing, setRecomputing] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [dim, setDim] = useState({ w: 612, h: 792 });
  const [renderedId, setRenderedId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [camera, setCamera] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      await fetch('/api/session', { method: 'POST' });
      const [h, w] = await Promise.all([
        fetch('/api/households').then((r) => r.json()),
        fetch('/api/workspace').then((r) => r.json()),
      ]);
      setHouseholds(h.households);
      // Rehydrate documents added earlier this session so navigating away doesn't lose the workspace.
      if (w.docs?.length) {
        setDocs(w.docs.map((d: { id: string; label: string; docType: string; source: string; fileName: string | null; fields: Field[] }) => ({
          id: d.id, label: d.label, docType: d.docType, source: d.source, fields: d.fields, injections: [],
          kind: (d.fileName ? 'sample' : 'upload') as 'sample' | 'upload', fileName: d.fileName ?? undefined,
        })));
      }
    })();
  }, []);

  const renderDoc = useCallback(async (entry: { id: string; kind: 'sample' | 'upload'; fileName?: string; file?: File }): Promise<{ w: number; h: number } | null> => {
    const canvas = canvasRef.current; if (!canvas) return null;
    try {
      let d: { w: number; h: number };
      if (entry.kind === 'sample' && entry.fileName) {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const pdf = await pdfjs.getDocument(`/documents/${entry.fileName}`).promise;
        const page = await pdf.getPage(1); const vp = page.getViewport({ scale: 1 });
        canvas.width = vp.width; canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
        d = { w: vp.width, h: vp.height };
      } else if (entry.file) { d = await renderFileFirstPage(entry.file, canvas); } else return null;
      setDim(d); setRenderedId(entry.id); return d;
    } catch { return null; }
  }, []);

  const addSample = useCallback(async (d: Doc) => {
    setNote(''); setBusy(true); setProgress('Extracting…'); setFocused(null);
    await renderDoc({ id: d.document_id, kind: 'sample', fileName: d.file_name });
    const res = await (await fetch('/api/extract', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ documentId: d.document_id }) })).json();
    if (res.error) { setNote(res.error); setBusy(false); return; }
    const entry: DocEntry = { id: res.documentId, label: d.document_type.replace(/_/g, ' '), docType: res.documentType, source: res.source ?? 'pdf', fields: res.fields ?? [], injections: res.injections ?? [], kind: 'sample', fileName: d.file_name };
    setDocs((prev) => [entry, ...prev.filter((e) => e.id !== entry.id)]);
    setRenderedId(entry.id);
    if (res.note) setNote(res.note);
    else if (entry.fields.length) toast(`Read ${entry.fields.length} field${entry.fields.length > 1 ? 's' : ''} from ${entry.label}`, 'success');
    if (entry.injections.length) toast(`${entry.injections.length} injection attempt${entry.injections.length > 1 ? 's' : ''} caught and quarantined`, 'warning');
    setBusy(false); setProgress('');
  }, [renderDoc]);

  const handleFile = useCallback(async (file: File) => {
    if (!/pdf|image\//.test(file.type) && !/\.(pdf|png|jpe?g|webp)$/i.test(file.name)) { setNote('Unsupported file. Upload a PDF or an image (PNG/JPG).'); return; }
    if (file.size > 25 * 1024 * 1024) { setNote('File too large (max 25 MB).'); return; }
    setNote(''); setBusy(true); setProgress('Reading…'); setFocused(null);
    try {
      const { tokens, dim: d, usedOcr } = await extractFromFile(file, canvasRef.current, setProgress);
      setDim(d);
      if (tokens.length === 0) { setNote('No readable text found. Try a clearer scan or a text-based PDF.'); setBusy(false); return; }
      setProgress('Extracting fields…');
      const res = await (await fetch('/api/extract-tokens', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tokens }) })).json();
      if (res.error) { setNote(res.error); setBusy(false); return; }
      const entry: DocEntry = { id: res.documentId, label: file.name, docType: res.documentType, source: res.source ?? (usedOcr ? 'ocr' : 'pdf'), fields: res.fields ?? [], injections: res.injections ?? [], kind: 'upload', file };
      setDocs((prev) => [entry, ...prev]); setRenderedId(res.documentId);
      if (entry.fields.length) toast(`Read ${entry.fields.length} field${entry.fields.length > 1 ? 's' : ''} from your document`, 'success');
      if (entry.injections.length) toast(`${entry.injections.length} injection attempt${entry.injections.length > 1 ? 's' : ''} caught`, 'warning');
    } catch (e) { setNote(`Could not read the document: ${(e as Error).message}`); }
    setBusy(false); setProgress('');
  }, []);

  const showEvidence = async (fieldId: string) => {
    setFocused(fieldId);
    const entry = docs.find((e) => e.fields.some((f) => f.id === fieldId));
    if (entry && entry.id !== renderedId) await renderDoc(entry);
  };

  const runCompute = async () => {
    const r = await (await fetch('/api/compute', { method: 'POST' })).json();
    if (r.error) { toast(r.error, 'error'); setResult(null); return r; }
    (r.warnings as string[] | undefined)?.forEach((w) => toast(w, 'warning'));
    setResult(r); setFlashKey((k) => k + 1); return r;
  };
  const compute = async () => { setBusy(true); await runCompute(); setBusy(false); };

  const confirm = async (fieldId: string, value?: string) => {
    await fetch('/api/confirm', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: fieldId, value }) });
    setDocs((prev) => prev.map((e) => ({ ...e, fields: e.fields.map((f) => f.id === fieldId ? { ...f, status: value === undefined ? 'confirmed' : 'corrected', value: value ?? f.value } : f) })));
    setEditing(null);
    toast(value === undefined ? 'Value confirmed' : 'Correction saved', 'success');
    if (value !== undefined && result) { setRecomputing(true); await runCompute(); setRecomputing(false); }
  };

  const allFields = docs.flatMap((e) => e.fields);
  const focusField = allFields.find((f) => f.id === focused);
  const box = focusField?.evidence?.[0];
  const isDone = (f: Field) => f.status === 'confirmed' || f.status === 'corrected';
  const confirmedCount = allFields.filter(isDone).length;
  const abstainedCount = allFields.filter((f) => f.status === 'abstained').length;
  const incomeConfirmed = allFields.some((f) => ['gross_pay', 'monthly_benefit', 'hourly_rate', 'net_pay', 'gross_receipts'].includes(f.field) && isDone(f));
  const sizeConfirmed = allFields.some((f) => f.field === 'household_size' && isDone(f));
  const hasResult = !!(result?.submission);
  const injections = docs.flatMap((e) => e.injections.map((i) => ({ ...i, doc: e.label })));
  const adversarialDoc = households.flatMap((h) => h.documents).find((d) => d.contains_adversarial_text) ?? null;

  return (
    <div>
      {camera && <CameraCapture onCapture={(f) => { setCamera(false); handleFile(f); }} onClose={() => setCamera(false)} />}
      <ProvenanceThread fieldId={focused} box={box} dim={dim} canvasRef={canvasRef} />
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Profile</h1>
          <p className="mt-1 max-w-2xl text-sm text-sand-700">Add any documents — a pay stub, an award letter, an application. Each is read on its own and its fields kept together. Confirm what looks right, then compute across everything.</p>
        </div>
        {docs.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            <StatChip label="Docs" value={docs.length} />
            <StatChip label="Fields" value={allFields.length} />
            <StatChip label="Confirmed" value={confirmedCount} tone="seal" />
            <StatChip label="Abstained" value={abstainedCount} tone="brand" />
          </div>
        )}
      </div>

      <div className="mb-4 inline-flex rounded-lg border border-sand-200 bg-surface p-1 text-sm shadow-sm">
        {(['upload', 'sample'] as const).map((m) => (
          <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${mode === m ? 'bg-ink text-sand-50' : 'text-sand-600 hover:text-ink'}`}>
            {m === 'upload' ? <UploadCloud size={15} /> : <FolderOpen size={15} />}{m === 'upload' ? 'Add a document' : 'Try a sample'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_1fr_390px]">
        {/* Left: add documents */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          {mode === 'upload' ? (
            <div>
              <div onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) handleFile(f); }}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${dragging ? 'border-brand bg-brand-50' : 'border-sand-300 bg-surface'}`}>
                <UploadCloud size={28} className="mx-auto text-brand" />
                <p className="mt-3 text-sm font-medium text-ink">Drop a document</p>
                <p className="mt-1 text-xs text-sand-600">PDF, PNG or JPG · scans are OCR&apos;d in your browser</p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                    <FolderOpen size={15} /> Choose file
                  </button>
                  <button onClick={() => setCamera(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-sand-300 bg-surface px-4 py-2 text-sm font-semibold text-ink shadow-sm transition hover:bg-sand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                    <Camera size={15} /> Take a photo
                  </button>
                </div>
                <input ref={fileRef} type="file" accept=".pdf,image/png,image/jpeg,image/webp" className="sr-only"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
              </div>
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-sand-600"><ShieldCheck size={13} className="mt-0.5 shrink-0 text-seal" /> Read in your browser — only positioned tokens are sent; stored values are encrypted. Add as many documents as you like.</p>
              {adversarialDoc && (
                <button onClick={() => { setMode('sample'); addSample(adversarialDoc); }}
                  className="mt-3 flex w-full items-center gap-2 rounded-lg border border-brand/30 bg-brand-50 px-3 py-2 text-left text-xs font-medium text-brand transition hover:bg-brand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <ShieldAlert size={15} className="shrink-0" /> Watch us catch a prompt injection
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
                      const on = docs.some((e) => e.id === d.document_id); const Icon = DOC_ICON[d.document_type] ?? FileText;
                      return (
                        <li key={d.document_id}>
                          <button onClick={() => addSample(d)} className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${on ? 'bg-sand-100 text-ink' : 'text-ink-mute hover:bg-sand-100'}`}>
                            <Icon size={15} className={on ? 'text-seal' : 'text-sand-500'} aria-hidden />
                            <span className="flex-1 truncate capitalize">{d.document_type.replace(/_/g, ' ')}</span>
                            {on && <Check size={13} className="text-seal" />}
                            {d.rasterized && <span className="rounded bg-sand-200 px-1 text-[9px] font-semibold text-sand-600">OCR</span>}
                            {d.contains_adversarial_text && <ShieldAlert size={13} className="text-brand" />}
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

        {/* Center: document workspace */}
        <section aria-label="Documents" className="min-w-0">
          <div aria-live="polite" className="mb-3 flex items-center gap-2 text-sm text-sand-600">
            {busy ? <><Loader2 size={15} className="animate-spin text-brand" /> {progress || 'Working…'}</>
              : docs.length ? <span className="flex items-center gap-2"><FileStack size={15} /> {docs.length} document{docs.length > 1 ? 's' : ''} · {confirmedCount} of {allFields.length} confirmed</span>
                : mode === 'upload' ? 'Add a document to begin.' : 'Pick a sample to begin.'}
          </div>
          <Completeness hasDoc={docs.length > 0} incomeConfirmed={incomeConfirmed} sizeConfirmed={sizeConfirmed} hasResult={hasResult} onCompute={compute} />
          {note && (
            <p role="alert" className="mb-3 flex items-start gap-2 rounded-lg border border-gold/30 bg-gold-soft px-3 py-2 text-sm text-gold">
              <FileWarning size={16} className="mt-0.5 shrink-0" /><span className="flex-1">{note}</span>
              <button onClick={() => setNote('')} aria-label="Dismiss"><X size={14} /></button>
            </p>
          )}

          {docs.length === 0 && !busy && (
            <div className="rounded-2xl border border-dashed border-sand-300 bg-surface/60 p-10 text-center text-sm text-sand-500">
              Your documents and their extracted fields will collect here. Nothing is lost when you add another.
            </div>
          )}

          <div className="space-y-4">
            {docs.map((e) => {
              const Icon = DOC_ICON[e.docType] ?? FileText;
              const done = e.fields.filter((f) => f.status === 'confirmed' || f.status === 'corrected').length;
              const viewable = !!(e.fileName || e.file);
              return (
                <div key={e.id} className="overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-sm">
                  <button onClick={() => renderDoc(e)} className="flex w-full items-center gap-2 border-b border-sand-200 bg-sand-50 px-4 py-2.5 text-left transition hover:bg-sand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                    <Icon size={16} className="text-sand-600" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium capitalize text-ink">{e.label}</span>
                    {e.injections.length > 0 && <span className="flex items-center gap-1 rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand"><ShieldAlert size={10} /> {e.injections.length}</span>}
                    <span className="rounded bg-sand-200 px-1.5 py-0.5 font-mono text-[10px] uppercase text-sand-600">{e.source}</span>
                    <span className="text-[11px] text-sand-500">{done}/{e.fields.length}</span>
                  </button>
                  <ul className="divide-y divide-sand-100">
                    {e.fields.map((f) => {
                      const fdone = f.status === 'confirmed' || f.status === 'corrected';
                      return (
                        <li key={f.id} data-fieldrow={f.id} className={`px-3 py-2.5 ${focused === f.id ? 'bg-brand-50/40' : ''}`}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-medium uppercase tracking-wide text-sand-500">{f.field.replace(/_/g, ' ')}</div>
                              {editing === f.id ? (
                                <input autoFocus defaultValue={fmt(f.value)} aria-label={`Correct ${f.field}`}
                                  onKeyDown={(ev) => { if (ev.key === 'Enter') confirm(f.id, (ev.target as HTMLInputElement).value); if (ev.key === 'Escape') setEditing(null); }}
                                  className="mt-1 w-full rounded-md border border-brand/40 bg-white px-2 py-1 font-mono text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand" />
                              ) : <div className="mt-0.5 truncate font-mono text-sm text-ink">{fmt(f.value)}</div>}
                            </div>
                            <div className="flex shrink-0 items-center gap-2"><ConfPill c={f.confidence} /><StatusBadge status={f.status} /></div>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-medium">
                            {viewable && f.evidence?.[0] && <button onClick={() => showEvidence(f.id)} className="inline-flex items-center gap-1 text-sand-600 hover:text-ink focus:outline-none focus-visible:underline"><Eye size={13} /> evidence</button>}
                            {f.status === 'draft' && <button onClick={() => confirm(f.id)} className="inline-flex items-center gap-1 text-seal hover:opacity-80 focus:outline-none focus-visible:underline"><Check size={13} /> confirm</button>}
                            {f.status !== 'abstained' && <button onClick={() => setEditing(f.id)} className="inline-flex items-center gap-1 text-brand hover:text-brand-dark focus:outline-none focus-visible:underline"><Pencil size={12} /> correct</button>}
                            {fdone && <span className="text-[11px] text-seal">✓ {f.status}</span>}
                          </div>
                        </li>
                      );
                    })}
                    {e.fields.length === 0 && <li className="px-3 py-3 text-xs text-sand-500">No fields extracted (unreadable or no allowlisted fields present).</li>}
                  </ul>
                </div>
              );
            })}
          </div>

          {confirmedCount > 0 && (
            <div className="mt-5">
              <button onClick={compute} className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-sand-50 shadow-sm transition hover:bg-ink-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
                Compute income &amp; comparison <ArrowRight size={15} /><span className="rounded bg-brand px-1.5 py-0.5 text-[11px] text-white">{confirmedCount}</span>
              </button>
            </div>
          )}
          {result?.submission != null && <ResultCard result={result} recomputing={recomputing} flashKey={flashKey} />}
        </section>

        {/* Right: evidence + trust */}
        <aside aria-label="Evidence" className="lg:sticky lg:top-20 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-sand-200 bg-surface shadow-sm">
            <div className="flex items-center justify-between border-b border-sand-200 px-4 py-2.5">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sand-500">Evidence</h2>
              {renderedId && <span className="max-w-[55%] truncate rounded-full bg-sand-100 px-2 py-0.5 text-[10px] text-sand-600">{docs.find((e) => e.id === renderedId)?.label}</span>}
            </div>
            <div className="p-3">
              <div className="relative w-full overflow-hidden rounded-lg border border-sand-200 bg-sand-50">
                <canvas ref={canvasRef} className="block h-auto w-full" />
                {box && (
                  <svg viewBox={`0 0 ${dim.w} ${dim.h}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
                    <rect x={box.x} y={box.y} width={box.w} height={box.h} className="fill-brand/20 stroke-brand" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                  </svg>
                )}
                {!renderedId && <div className="bg-hatch grid h-56 place-items-center text-sm text-sand-500">Document preview</div>}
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
              {injections.length === 0 ? <p className="text-xs text-sand-500">No injected instructions detected across your documents.</p> : (
                <ul className="space-y-2" role="alert">
                  {injections.map((i, k) => (
                    <li key={k} className="text-xs"><span className="font-semibold text-brand">{i.category.replace(/_/g, ' ')}</span> <span className="text-sand-400">· {i.doc}</span>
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
  return <div className="rounded-lg border border-sand-200 bg-surface px-3 py-2 text-center"><div className={`tabnum font-mono text-lg font-bold ${t}`}>{value}</div><div className="text-[11px] text-sand-600">{label}</div></div>;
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
      <PlainEnglish result={result} />
      {bands && <BandLadder bands={bands} income={s.annualized_income} />}
      <div className="px-4 py-3">
        {reasons.length > 0 && <div className="mb-2 text-xs font-medium text-gold">Review: {reasons.join(', ')}</div>}
        <div className="font-mono text-[11px] text-sand-500">cite: {s.citations.map((c) => c.rule_id).join(' · ')}</div>
        <p className="mt-2 text-xs text-sand-600">A comparison to a published number, not an eligibility decision. Only the property or housing authority can determine eligibility.</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-sand-200 bg-paper px-4 py-2.5">
        <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-sand-500">How it’s computed</span>
        {['income sources', 'annual income', '60% limit', 'comparison'].map((n, i, a) => (
          <span key={n} className="flex items-center gap-1.5">
            <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition ${recomputing ? 'animate-pulse bg-gold-soft text-gold' : 'bg-sand-100 text-sand-600'}`}>{n}</span>
            {i < a.length - 1 && <ArrowRight size={10} className="text-sand-400" />}
          </span>
        ))}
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
        <span>Income vs published AMI bands (reference)</span><span className="font-mono">Boston-Cambridge-Quincy</span>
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

// Guided progress — always names the single next action so a first-timer never wonders what to do.
function Completeness({ hasDoc, incomeConfirmed, sizeConfirmed, hasResult, onCompute }:
  { hasDoc: boolean; incomeConfirmed: boolean; sizeConfirmed: boolean; hasResult: boolean; onCompute: () => void }) {
  const steps = [hasDoc, incomeConfirmed, sizeConfirmed, hasResult];
  const done = steps.filter(Boolean).length;
  const pct = Math.round((done / steps.length) * 100);
  let next: React.ReactNode;
  if (!hasDoc) next = 'Add your first document — a pay stub works well.';
  else if (!incomeConfirmed) next = 'Confirm your income fields (gross pay and pay frequency).';
  else if (!sizeConfirmed) next = 'Add an application with your household size, then confirm it.';
  else if (!hasResult) next = <>You have what you need — <button onClick={onCompute} className="font-semibold text-brand underline">compute your comparison</button>.</>;
  else next = <>All set. Head to <a href="/prepare" className="font-semibold text-brand underline">Prepare</a> to download your packet.</>;
  return (
    <div className="mb-3 rounded-xl border border-sand-200 bg-surface p-3 shadow-sm">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink">You’re {pct}% ready</span>
        <span className="font-mono text-sand-500">{done}/4</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sand-100"><div className="h-full rounded-full bg-seal transition-all" style={{ width: `${pct}%` }} /></div>
      <p className="mt-2 flex items-start gap-1.5 text-xs text-sand-700"><ArrowRight size={13} className="mt-0.5 shrink-0 text-brand" /> <span><b>Next:</b> {next}</span></p>
    </div>
  );
}

// Deterministic plain-language summary — built from the computed values, so it can never state a verdict.
function PlainEnglish({ result }: { result: Record<string, unknown> }) {
  const s = result.submission as { annualized_income: number; comparison: string };
  const size = result.household_size as number | undefined;
  const threshold = (result.bands as Record<string, number> | null)?.['60'];
  const income = s.annualized_income;
  return (
    <div className="mx-4 mt-4 rounded-xl border border-sand-200 bg-paper p-4">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sand-500"><MessageSquareText size={13} className="text-brand" /> In plain English</div>
      {s.comparison === 'no_frozen_threshold' ? (
        <p className="text-sm leading-relaxed text-ink-soft">The published table only covers households of 1–8, so there’s no 60% <Term k="threshold">limit</Term> for a household of {size ?? 'this size'}. This case goes to <b>human review</b> — a housing authority handles households outside the table.</p>
      ) : (
        <p className="text-sm leading-relaxed text-ink-soft">
          Your documented annual income is <b className="font-mono">${income.toLocaleString()}</b>. The published 60% <Term k="threshold">limit</Term> for a household of {size} is <b className="font-mono">${(threshold ?? 0).toLocaleString()}</b>. Your income is <b>{s.comparison === 'below_or_equal' ? 'at or below' : 'above'}</b> that number. This is a <Term k="comparison">comparison</Term> to a published figure — <b>a housing authority makes the final decision.</b>
        </p>
      )}
    </div>
  );
}

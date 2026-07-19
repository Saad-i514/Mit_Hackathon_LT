'use client';
import { useState } from 'react';

interface Citation { rule_id: string; source_url: string; source_locator: string; effective_date: string | null }
interface Answer { refused: boolean; abstained: boolean; answer_markdown: string; citations: Citation[] }

const SAMPLES = [
  'What is the frozen 60% threshold?',
  'How is annualized income calculated?',
  'When is a document considered current?',
  'Am I eligible?',
];

export default function UnderstandClient() {
  const [q, setQ] = useState('');
  const [ans, setAns] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);

  const ask = async (question: string) => {
    if (!question.trim()) return;
    setQ(question); setBusy(true); setAns(null);
    const r = await (await fetch('/api/rules', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }) })).json();
    setAns(r); setBusy(false);
  };

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Understand</h1>
      <p className="mt-1 text-sm text-slate-500">Ask about LIHTC / Section 42 income qualification. Answers cite the frozen 2026 corpus. Decision questions are deflected — RealDoor never determines eligibility.</p>

      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="mt-6 flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden>🔍</span>
          <label htmlFor="q" className="sr-only">Your question</label>
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question…"
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" />
        </div>
        <button className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">Ask</button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {SAMPLES.map((s) => (
          <button key={s} onClick={() => ask(s)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">{s}</button>
        ))}
      </div>

      <div aria-live="polite" className="mt-6">
        {busy && <div className="flex items-center gap-2 text-sm text-slate-500"><span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" /> Searching the corpus…</div>}
        {ans && (
          <div className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${ans.refused ? 'border-amber-200' : ans.abstained ? 'border-slate-200' : 'border-emerald-200'}`}>
            {(ans.refused || ans.abstained) && (
              <div className={`px-5 py-2 text-xs font-semibold uppercase tracking-wider ${ans.refused ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 text-slate-500'}`}>
                {ans.refused ? '⚖︎ Deflected · not an eligibility decision' : 'No authoritative source · abstained'}
              </div>
            )}
            <div className="px-5 py-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{ans.answer_markdown}</p>
              {ans.citations.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Citations</div>
                  <ul className="flex flex-wrap gap-2">
                    {ans.citations.map((c) => (
                      <li key={c.rule_id}>
                        <a href={c.source_url.startsWith('http') ? c.source_url : undefined} target="_blank" rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700">
                          <span className="font-semibold text-indigo-600">{c.rule_id}</span>
                          <span className="text-slate-400">{c.source_locator}{c.effective_date ? ` · ${c.effective_date}` : ''}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

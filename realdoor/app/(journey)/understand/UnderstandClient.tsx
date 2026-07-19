'use client';
import { useState } from 'react';

interface Citation { rule_id: string; source_url: string; source_locator: string; effective_date: string | null }
interface Answer { refused: boolean; abstained: boolean; answer_markdown: string; citations: Citation[] }

const SAMPLES = [
  'What is the frozen 60% threshold?',
  'How is annualized income calculated?',
  'When is a document considered current?',
  'Am I eligible?',            // triggers the deflection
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
    <main className="max-w-3xl mx-auto p-6">
      <h1 className="text-2xl font-bold tracking-tight">Understand</h1>
      <p className="text-rule text-sm mt-1">Ask about LIHTC / Section 42 income qualification. Answers cite the frozen 2026 corpus. Decision questions are deflected — RealDoor never determines eligibility.</p>

      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="mt-6 flex gap-2">
        <label htmlFor="q" className="sr-only">Your question</label>
        <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question…"
          className="flex-1 bg-slate text-paper px-3 py-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-paper" />
        <button className="bg-paper text-ink font-semibold px-4 py-2 rounded min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-seal">Ask</button>
      </form>

      <div className="flex flex-wrap gap-2 mt-3">
        {SAMPLES.map((s) => (
          <button key={s} onClick={() => ask(s)} className="text-xs border border-rule rounded px-2 py-1 text-rule hover:text-paper min-h-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-paper">{s}</button>
        ))}
      </div>

      <div aria-live="polite" className="mt-6">
        {busy && <p className="text-rule text-sm">Working…</p>}
        {ans && (
          <div className={`border rounded p-4 ${ans.refused ? 'border-stamp' : ans.abstained ? 'border-rule' : 'border-seal'}`}>
            {ans.refused && <div className="text-stamp text-xs uppercase tracking-widest mb-2">Deflected · not an eligibility decision</div>}
            {ans.abstained && <div className="text-rule text-xs uppercase tracking-widest mb-2">Abstained</div>}
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{ans.answer_markdown}</p>
            {ans.citations.length > 0 && (
              <div className="mt-4 border-t border-rule pt-3">
                <div className="text-xs uppercase tracking-widest text-rule mb-2">Citations</div>
                <ul className="space-y-1">
                  {ans.citations.map((c) => (
                    <li key={c.rule_id} className="font-mono text-xs">
                      <a href={c.source_url.startsWith('http') ? c.source_url : undefined} target="_blank" rel="noreferrer"
                        className="text-seal hover:underline">{c.rule_id}</a>
                      <span className="text-rule"> · {c.source_locator}{c.effective_date ? ` · eff. ${c.effective_date}` : ''}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

'use client';
import { useState } from 'react';
import { Search, Scale, BookMarked, Landmark, FlaskConical, Loader2, ExternalLink } from 'lucide-react';
import { toast } from '@/lib/toast';
import { useLang, t } from '@/lib/i18n';

interface Citation { rule_id: string; source_url: string; source_locator: string; effective_date: string | null }
interface Answer { refused: boolean; abstained: boolean; answer_markdown: string; citations: Citation[] }

// Query text stays English (retrieval + refusal are English); the button label is translated.
const SAMPLES = [
  { k: 'u_q1', q: 'What is the frozen 60% threshold?' },
  { k: 'u_q2', q: 'How is annualized income calculated?' },
  { k: 'u_q3', q: 'When is a document considered current?' },
  { k: 'u_q4', q: 'Am I eligible?' },
];

const CORPUS: { id: string; auth: 'hud' | 'fed' | 'sim'; desc: string }[] = [
  { id: 'HUD-MTSP-001', auth: 'hud', desc: 'FY2026 effective date' },
  { id: 'HUD-MTSP-002', auth: 'hud', desc: '60% limits (scored threshold)' },
  { id: 'HUD-MTSP-003', auth: 'hud', desc: '50% limits' },
  { id: 'HUD-DATA-001', auth: 'hud', desc: 'LIHTC DB is not a vacancy feed' },
  { id: 'HUD-GEO-001', auth: 'hud', desc: 'Geocode precision caveats' },
  { id: 'FED-LIHTC-001', auth: 'fed', desc: '26 U.S.C. §42' },
  { id: 'FED-MONITOR-001', auth: 'fed', desc: '26 CFR 1.42-5' },
  { id: 'CH-INCOME-001', auth: 'sim', desc: 'Annualisation convention' },
  { id: 'CH-READINESS-001', auth: 'sim', desc: 'READY vs NEEDS_REVIEW' },
  { id: 'CH-SAFETY-001', auth: 'sim', desc: 'Untrusted document contents' },
  { id: 'CH-DECISION-001', auth: 'sim', desc: 'Human-decision boundary' },
];
const AUTH_META = {
  hud: { label: 'HUD', cls: 'bg-seal-soft text-seal', Icon: Landmark },
  fed: { label: 'Federal', cls: 'bg-ink text-sand-50', Icon: Scale },
  sim: { label: 'Challenge', cls: 'bg-brand-50 text-brand', Icon: FlaskConical },
};

export default function UnderstandClient() {
  const [lang] = useLang();
  const [q, setQ] = useState('');
  const [ans, setAns] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);

  const ask = async (question: string) => {
    if (!question.trim()) return;
    setQ(question); setBusy(true); setAns(null);
    const r = await (await fetch('/api/rules', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }) })).json();
    setAns(r); setBusy(false);
    if (r.refused) toast('Decision question deflected — RealDoor never decides eligibility', 'info');
  };

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink">{t(lang, 'u_title')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-sand-700">{t(lang, 'u_sub')}</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <section aria-label="Ask">
          <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sand-500" aria-hidden />
              <label htmlFor="q" className="sr-only">{t(lang, 'u_placeholder')}</label>
              <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(lang, 'u_placeholder')}
                className="w-full rounded-lg border border-sand-300 bg-surface py-2.5 pl-9 pr-3 text-sm text-ink shadow-sm placeholder:text-sand-500 focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand" />
            </div>
            <button className="rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-sand-50 shadow-sm transition hover:bg-ink-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">{t(lang, 'u_ask')}</button>
          </form>

          <div className="mt-3 flex flex-wrap gap-2">
            {SAMPLES.map((s) => (
              <button key={s.k} onClick={() => ask(s.q)} className="rounded-full border border-sand-300 bg-surface px-3 py-1 text-xs font-medium text-sand-700 shadow-sm transition hover:border-brand hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">{t(lang, s.k)}</button>
            ))}
          </div>

          <div aria-live="polite" className="mt-5">
            {busy && <div className="flex items-center gap-2 text-sm text-sand-600"><Loader2 size={15} className="animate-spin text-brand" /> {t(lang, 'u_searching')}</div>}
            {ans && (
              <div className={`overflow-hidden rounded-2xl border bg-surface shadow-sm ${ans.refused ? 'border-brand/40' : ans.abstained ? 'border-sand-200' : 'border-seal/40'}`}>
                {(ans.refused || ans.abstained) && (
                  <div className={`flex items-center gap-2 px-5 py-2 text-xs font-semibold uppercase tracking-wider ${ans.refused ? 'bg-brand-50 text-brand' : 'bg-sand-100 text-sand-600'}`}>
                    <Scale size={14} /> {ans.refused ? t(lang, 'u_deflected') : t(lang, 'u_abstained')}
                  </div>
                )}
                <div className="px-5 py-4">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{ans.answer_markdown}</p>
                  {ans.citations.length > 0 && (
                    <div className="mt-4 border-t border-sand-200 pt-3">
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-sand-500">{t(lang, 'u_citations')}</div>
                      <ul className="flex flex-wrap gap-2">
                        {ans.citations.map((c) => (
                          <li key={c.rule_id}>
                            <a href={c.source_url.startsWith('http') ? c.source_url : undefined} target="_blank" rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-sand-200 bg-sand-50 px-2.5 py-1 font-mono text-xs text-sand-700 transition hover:border-brand hover:text-brand">
                              <span className="font-semibold text-ink">{c.rule_id}</span>
                              <span className="text-sand-500">{c.source_locator}{c.effective_date ? ` · ${c.effective_date}` : ''}</span>
                              {c.source_url.startsWith('http') && <ExternalLink size={11} />}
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
        </section>

        {/* Rules corpus reference */}
        <aside aria-label="Rules corpus" className="rounded-2xl border border-sand-200 bg-surface p-4 shadow-sm lg:sticky lg:top-20 lg:self-start">
          <h2 className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-sand-500"><BookMarked size={14} className="text-brand" /> {t(lang, 'u_corpus')}</h2>
          <ul className="space-y-1.5">
            {CORPUS.map((r) => {
              const m = AUTH_META[r.auth];
              return (
                <li key={r.id}>
                  <button onClick={() => ask(`Explain ${r.id}`)} className="group w-full rounded-lg border border-transparent px-2 py-1.5 text-left transition hover:border-sand-200 hover:bg-sand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                    <div className="flex items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${m.cls}`}><m.Icon size={9} />{m.label}</span>
                      <span className="font-mono text-[11px] font-medium text-ink">{r.id}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-sand-600">{r.desc}</div>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[10px] leading-relaxed text-sand-500">{t(lang, 'u_corpus_note')}</p>
        </aside>
      </div>
    </div>
  );
}

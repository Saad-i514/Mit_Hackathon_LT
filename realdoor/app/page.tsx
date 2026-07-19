'use client';
import Link from 'next/link';
import { FileText, MessagesSquare, ClipboardCheck, ArrowRight, ShieldCheck, ScanLine, Calculator, Lock } from 'lucide-react';
import NavBar from './NavBar';
import { useLang, t } from '@/lib/i18n';

export default function Home() {
  const [lang] = useLang();
  const steps = [
    { n: '01', title: t(lang, 's1t'), Icon: FileText, desc: t(lang, 's1d') },
    { n: '02', title: t(lang, 's2t'), Icon: MessagesSquare, desc: t(lang, 's2d') },
    { n: '03', title: t(lang, 's3t'), Icon: ClipboardCheck, desc: t(lang, 's3d') },
  ];
  const stats = [
    { v: '100%', k: t(lang, 'stat_precision') }, { v: '96%', k: t(lang, 'stat_span') },
    { v: '24', k: t(lang, 'stat_adv') }, { v: '0', k: t(lang, 'stat_verdicts') },
  ];
  const principles = [
    { Icon: ScanLine, t: t(lang, 'g1t'), d: t(lang, 'g1d') },
    { Icon: Calculator, t: t(lang, 'g2t'), d: t(lang, 'g2d') },
    { Icon: ShieldCheck, t: t(lang, 'g3t'), d: t(lang, 'g3d') },
    { Icon: Lock, t: t(lang, 'g4t'), d: t(lang, 'g4d') },
  ];

  return (
    <main className="min-h-screen bg-paper">
      <NavBar />
      <section className="bg-grid">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-sand-200 bg-surface px-3 py-1 text-xs font-medium text-sand-700 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" /> LIHTC · Section 42 · FY2026 MTSP · eff. 2026-05-01
          </span>
          <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-6xl">
            {t(lang, 'hero_a')} <span className="text-brand">{t(lang, 'hero_em')}</span> {t(lang, 'hero_b')}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-sand-700">{t(lang, 'hero_sub')}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/profile" className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
              {t(lang, 'start_profile')} <ArrowRight size={16} />
            </Link>
            <Link href="/understand" className="inline-flex items-center rounded-lg border border-sand-300 bg-surface px-6 py-3 text-sm font-semibold text-ink shadow-sm transition hover:bg-sand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              {t(lang, 'ask_rules')}
            </Link>
          </div>

          <dl className="mt-14 grid max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-sand-200 bg-sand-200 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.k} className="bg-surface px-5 py-4">
                <dd className="tabnum font-mono text-2xl font-bold text-ink">{s.v}</dd>
                <dt className="mt-0.5 text-xs text-sand-600">{s.k}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-t border-sand-200 bg-surface">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-sand-600">{t(lang, 'journey')}</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {steps.map(({ n, title, Icon, desc }) => (
              <div key={n} className="group relative rounded-2xl border border-sand-200 bg-paper p-6 transition hover:border-sand-300 hover:shadow-sm">
                <span className="absolute right-5 top-5 font-mono text-xs text-sand-400">{n}</span>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-sand-50 transition group-hover:bg-brand"><Icon size={20} /></span>
                <h3 className="mt-4 text-lg font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-sand-700">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="guarantees" className="scroll-mt-20 border-t border-sand-200">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-sand-600">{t(lang, 'guarantees_title')}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {principles.map(({ Icon, t: title, d }) => (
              <div key={title} className="rounded-2xl border border-sand-200 bg-surface p-5">
                <Icon size={20} className="text-brand" />
                <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-sand-600">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-12 max-w-2xl text-sm text-sand-600">{t(lang, 'closing')}</p>
        </div>
      </section>
    </main>
  );
}

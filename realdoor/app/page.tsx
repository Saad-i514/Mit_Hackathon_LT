import Link from 'next/link';
import { FileText, MessagesSquare, ClipboardCheck, ArrowRight, ShieldCheck, ScanLine, Calculator, Lock } from 'lucide-react';

const STEPS = [
  { n: '01', title: 'Profile', Icon: FileText, desc: 'Upload household documents. We extract allowlisted fields, show exactly where each value sits on the page, and you confirm or correct every one before anything downstream runs.' },
  { n: '02', title: 'Understand', Icon: MessagesSquare, desc: 'Ask about LIHTC / Section 42 income qualification. Answers cite the frozen 2026 rule corpus with effective dates. Decision questions are deflected, never answered.' },
  { n: '03', title: 'Prepare', Icon: ClipboardCheck, desc: 'See what is missing or expired against the checklist, then download a readiness packet you fully control. No send path exists anywhere in the product.' },
];

const STATS = [
  { v: '100%', k: 'Field precision' },
  { v: '96%', k: 'Span-locator accuracy' },
  { v: '24', k: 'Adversarial tests' },
  { v: '0', k: 'Eligibility verdicts' },
];

const PRINCIPLES = [
  { Icon: ScanLine, t: 'Evidence, not assertions', d: 'Every value points to a real rectangle on the page — from the PDF text layer or OCR, never the model.' },
  { Icon: Calculator, t: 'Deterministic math', d: 'A pure calculator produces every number against published HUD limits. The model never computes.' },
  { Icon: ShieldCheck, t: 'Structurally verdict-free', d: 'The output schema has no eligible / score / rank field. It cannot render a decision by construction.' },
  { Icon: Lock, t: 'Private by default', d: 'Field values are encrypted at rest; names and addresses stay out of logs and off the packet unless you opt in.' },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-paper">
      <div className="border-b border-sand-200 bg-surface">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-4">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-brand font-bold text-white">R</span>
          <span className="text-sm font-semibold tracking-tight text-ink">RealDoor</span>
          <span className="rounded-full border border-sand-200 px-2 py-0.5 text-[11px] text-sand-600">Challenge 03 · RealPage × Hack-Nation</span>
          <Link href="/profile" className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-sand-50 transition hover:bg-ink-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            Launch app <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      <section className="bg-grid">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-sand-200 bg-surface px-3 py-1 text-xs font-medium text-sand-700 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" /> LIHTC · Section 42 · FY2026 MTSP · eff. 2026-05-01
          </span>
          <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-6xl">
            Know where you stand <span className="text-brand">before</span> you apply.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-sand-700">
            A renter-side copilot that extracts your documents, explains the rules with citations, runs the exact
            income math against published HUD limits, and prepares a packet you control. You confirm every value.
            A qualified human decides.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/profile" className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
              Start your profile <ArrowRight size={16} />
            </Link>
            <Link href="/understand" className="inline-flex items-center rounded-lg border border-sand-300 bg-surface px-6 py-3 text-sm font-semibold text-ink shadow-sm transition hover:bg-sand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              Ask about the rules
            </Link>
          </div>

          <dl className="mt-14 grid max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-sand-200 bg-sand-200 sm:grid-cols-4">
            {STATS.map((s) => (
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
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-sand-600">The journey</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ n, title, Icon, desc }) => (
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

      <section className="border-t border-sand-200">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-sand-600">Built on four guarantees</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRINCIPLES.map(({ Icon, t, d }) => (
              <div key={t} className="rounded-2xl border border-sand-200 bg-surface p-5">
                <Icon size={20} className="text-brand" />
                <h3 className="mt-3 text-sm font-semibold text-ink">{t}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-sand-600">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-12 max-w-2xl text-sm text-sand-600">
            RealDoor never determines eligibility — it never approves, denies, scores, or ranks anyone. It compares
            your confirmed income to a published number. Only the property or housing authority decides.
          </p>
        </div>
      </section>
    </main>
  );
}

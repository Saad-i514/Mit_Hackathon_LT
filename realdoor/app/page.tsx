import Link from 'next/link';

const STEPS = [
  { n: '1', title: 'Profile', icon: '📄', desc: 'Upload documents. We extract the fields, show you exactly where each value came from, and you confirm every one.' },
  { n: '2', title: 'Understand', icon: '💡', desc: 'Ask about LIHTC / Section 42 income rules. Get answers with authoritative citations and effective dates.' },
  { n: '3', title: 'Prepare', icon: '✅', desc: 'See what’s missing or expired, then download a readiness packet you fully control. Nothing is sent anywhere.' },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-grid">
      <div className="mx-auto max-w-5xl px-6 py-20">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            LIHTC · Section 42 · FY2026 · Boston-Cambridge-Quincy
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Know where you stand — <span className="text-indigo-600">before</span> you apply.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
            RealDoor extracts your household documents, explains the rules, runs the exact income math against
            published HUD limits, and prepares a readiness packet. You confirm every value. A qualified human decides.
          </p>
          <div className="mt-9 flex items-center justify-center gap-3">
            <Link href="/profile"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
              Start your profile
              <span aria-hidden>→</span>
            </Link>
            <Link href="/understand"
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
              Ask a question
            </Link>
          </div>
        </div>

        <div className="mt-20 grid gap-6 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-lg" aria-hidden>{s.icon}</span>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Step {s.n}</div>
                  <div className="text-lg font-semibold text-slate-900">{s.title}</div>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>

        <p className="mx-auto mt-16 max-w-2xl text-center text-sm text-slate-500">
          RealDoor never determines eligibility — it never approves, denies, scores, or ranks anyone.
          It compares your confirmed income to a published number. Only the property or housing authority decides.
        </p>
      </div>
    </main>
  );
}

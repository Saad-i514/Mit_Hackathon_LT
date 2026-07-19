'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const STAGES = [
  { href: '/profile', n: 1, label: 'Profile' },
  { href: '/understand', n: 2, label: 'Understand' },
  { href: '/prepare', n: 3, label: 'Prepare' },
];

export default function JourneyNav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
      <nav aria-label="Journey stages" className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3">
        <Link href="/" className="flex items-center gap-2 rounded-md px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">R</span>
          <span className="text-sm font-semibold tracking-tight text-slate-900">RealDoor</span>
        </Link>
        <div className="mx-1 h-5 w-px bg-slate-200" aria-hidden />
        <ol className="flex items-center gap-1">
          {STAGES.map((s) => {
            const active = path === s.href;
            return (
              <li key={s.href}>
                <Link href={s.href} aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'}`}>
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-xs font-semibold ${
                    active ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'}`}>{s.n}</span>
                  {s.label}
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>
    </header>
  );
}

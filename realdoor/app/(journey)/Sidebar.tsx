'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, MessagesSquare, ClipboardCheck, ShieldCheck, Lock } from 'lucide-react';

const NAV = [
  { href: '/profile', n: 1, label: 'Profile', sub: 'Extract & confirm', Icon: FileText },
  { href: '/understand', n: 2, label: 'Understand', sub: 'Rules & citations', Icon: MessagesSquare },
  { href: '/prepare', n: 3, label: 'Prepare', sub: 'Checklist & packet', Icon: ClipboardCheck },
];

export default function Sidebar() {
  const path = usePathname();
  return (
    <aside className="hidden w-64 shrink-0 flex-col bg-ink text-sand-200 md:flex">
      <Link href="/" className="flex items-center gap-3 border-b border-white/10 px-5 py-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        <span className="grid h-9 w-9 place-items-center rounded-md bg-brand font-bold text-white shadow">R</span>
        <span>
          <span className="block text-sm font-semibold tracking-tight text-sand-50">RealDoor</span>
          <span className="block text-[11px] text-sand-500">Application-Readiness Copilot</span>
        </span>
      </Link>

      <nav aria-label="Stages" className="flex-1 px-3 py-5">
        <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-sand-600">Journey</div>
        <ul className="space-y-1">
          {NAV.map(({ href, n, label, sub, Icon }) => {
            const active = path === href;
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? 'page' : undefined}
                  className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                    active ? 'bg-white/10' : 'hover:bg-white/5'}`}>
                  {active && <span className="absolute left-0 top-1/2 h-6 -translate-y-1/2 rounded-r bg-brand" style={{ width: 3 }} />}
                  <Icon size={18} className={active ? 'text-brand' : 'text-sand-500 group-hover:text-sand-300'} aria-hidden />
                  <span className="min-w-0">
                    <span className={`block text-sm font-medium ${active ? 'text-sand-50' : 'text-sand-200'}`}>{label}</span>
                    <span className="block text-[11px] text-sand-600">{sub}</span>
                  </span>
                  <span className={`ml-auto font-mono text-[11px] ${active ? 'text-brand' : 'text-sand-700'}`}>0{n}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 px-5 py-4 text-[11px] leading-relaxed text-sand-500">
        <div className="mb-2 flex items-center gap-1.5 text-seal"><ShieldCheck size={13} /><span className="font-medium">Verdict-free</span></div>
        <dl className="space-y-1">
          <div className="flex justify-between"><dt>Program</dt><dd className="text-sand-300">LIHTC §42</dd></div>
          <div className="flex justify-between"><dt>Rule set</dt><dd className="font-mono text-sand-300">mtsp-2026.1</dd></div>
          <div className="flex justify-between"><dt>Effective</dt><dd className="font-mono text-sand-300">2026-05-01</dd></div>
        </dl>
        <div className="mt-3 flex items-center gap-1.5 rounded-md bg-white/5 px-2 py-1.5 text-sand-400">
          <Lock size={12} /><span>Synthetic data · encrypted at rest</span>
        </div>
      </div>
    </aside>
  );
}

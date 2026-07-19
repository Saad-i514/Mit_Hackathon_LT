'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, MessagesSquare, ClipboardCheck, ShieldCheck, Lock, Menu, X, CircleDot, MapPin } from 'lucide-react';
import ConsentGate from './ConsentGate';
import LangToggle from '../LangToggle';

const NAV = [
  { href: '/profile', n: 1, label: 'Profile', sub: 'Extract & confirm', Icon: FileText },
  { href: '/understand', n: 2, label: 'Understand', sub: 'Rules & citations', Icon: MessagesSquare },
  { href: '/prepare', n: 3, label: 'Prepare', sub: 'Checklist & packet', Icon: ClipboardCheck },
];
const MORE = [{ href: '/transparency', label: 'Transparency', sub: 'Registry & audit log', Icon: ShieldCheck }];
const NAMES: Record<string, string> = { '/profile': 'Profile', '/understand': 'Understand', '/prepare': 'Prepare', '/transparency': 'Transparency' };

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <>
      <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-3 border-b border-white/10 px-5 py-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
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
                <Link href={href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined}
                  className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${active ? 'bg-white/10' : 'hover:bg-white/5'}`}>
                  {active && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-brand" />}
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
        <div className="mt-5 px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-sand-600">Trust</div>
        <ul className="space-y-1">
          {MORE.map(({ href, label, sub, Icon }) => {
            const active = path === href;
            return (
              <li key={href}>
                <Link href={href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined}
                  className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${active ? 'bg-white/10' : 'hover:bg-white/5'}`}>
                  {active && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r bg-brand" />}
                  <Icon size={18} className={active ? 'text-brand' : 'text-sand-500 group-hover:text-sand-300'} aria-hidden />
                  <span className="min-w-0"><span className={`block text-sm font-medium ${active ? 'text-sand-50' : 'text-sand-200'}`}>{label}</span><span className="block text-[11px] text-sand-600">{sub}</span></span>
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
        <div className="mt-3 flex items-center gap-1.5 rounded-md bg-white/5 px-2 py-1.5 text-sand-400"><Lock size={12} /><span>Synthetic data · encrypted</span></div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-paper">
      <ConsentGate />
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-ink text-sand-200 md:flex">{nav}</aside>

      {/* Mobile drawer */}
      {open && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-ink text-sand-200 transition-transform duration-200 md:hidden ${open ? 'translate-x-0' : '-translate-x-full'}`} aria-hidden={!open}>
        <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 rounded-md p-1 text-sand-400 hover:text-sand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"><X size={18} /></button>
        {nav}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-sand-200 bg-surface/90 px-4 py-3 backdrop-blur sm:px-6">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-md p-1 text-ink hover:bg-sand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand md:hidden"><Menu size={20} /></button>
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
            <span className="hidden text-sand-500 sm:inline">RealDoor</span>
            <span className="hidden text-sand-300 sm:inline" aria-hidden>/</span>
            <span className="font-semibold text-ink">{NAMES[path] ?? 'Journey'}</span>
          </nav>

          {/* Horizontal stage nav (desktop) */}
          <nav aria-label="Stages" className="ml-5 hidden items-center gap-1 lg:flex">
            {NAV.map(({ href, n, label }) => {
              const active = path === href;
              return (
                <Link key={href} href={href} aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${active ? 'bg-ink text-sand-50' : 'text-sand-600 hover:bg-sand-100 hover:text-ink'}`}>
                  <span className={`font-mono text-[11px] ${active ? 'text-brand' : 'text-sand-400'}`}>0{n}</span>{label}
                </Link>
              );
            })}
            {MORE.map(({ href, label }) => {
              const active = path === href;
              return (
                <Link key={href} href={href} aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${active ? 'bg-ink text-sand-50' : 'text-sand-600 hover:bg-sand-100 hover:text-ink'}`}>
                  <ShieldCheck size={13} className={active ? 'text-brand' : 'text-sand-400'} />{label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <LangToggle />
            <span className="hidden items-center gap-1.5 rounded-full border border-sand-200 bg-sand-50 px-2.5 py-1 text-xs text-sand-700 lg:flex">
              <MapPin size={12} className="text-brand" /> Boston-Cambridge-Quincy, MA-NH
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-seal/30 bg-seal-soft px-2.5 py-1 text-xs font-medium text-seal">
              <CircleDot size={12} /> <span className="hidden sm:inline">Session active</span>
            </span>
          </div>
        </header>

        <main className="flex-1">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">{children}</div>
        </main>

        <footer className="border-t border-sand-200 px-4 py-4 text-xs text-sand-600 sm:px-6">
          RealDoor extracts, explains, calculates, and prepares. The renter confirms. A qualified human decides —
          RealDoor never approves, denies, scores, or ranks. · Synthetic data only.
        </footer>
      </div>
    </div>
  );
}

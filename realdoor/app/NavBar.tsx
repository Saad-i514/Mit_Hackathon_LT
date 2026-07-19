'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Menu, X, ArrowRight, FileText, MessagesSquare, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { useLang, t } from '@/lib/i18n';
import LangToggle from './LangToggle';

export default function NavBar() {
  const [lang] = useLang();
  const [open, setOpen] = useState(false);
  const links = [
    { href: '/profile', label: t(lang, 'nav_profile'), Icon: FileText },
    { href: '/understand', label: t(lang, 'nav_understand'), Icon: MessagesSquare },
    { href: '/prepare', label: t(lang, 'nav_prepare'), Icon: ClipboardCheck },
    { href: '#guarantees', label: t(lang, 'nav_guarantees'), Icon: ShieldCheck },
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-sand-200 bg-surface/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-brand font-bold text-white">R</span>
          <span className="text-sm font-semibold tracking-tight text-ink">RealDoor</span>
          <span className="hidden rounded-full border border-sand-200 px-2 py-0.5 text-[11px] text-sand-600 lg:inline">{t(lang, 'badge')}</span>
        </Link>

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 md:flex">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} className="rounded-full px-3 py-1.5 text-sm font-medium text-sand-700 transition hover:bg-sand-100 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">{label}</Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LangToggle />
          <Link href="/profile" className="hidden items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-sand-50 transition hover:bg-ink-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:inline-flex">
            {t(lang, 'launch')} <ArrowRight size={15} />
          </Link>
          <button onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Menu" className="rounded-md p-1.5 text-ink hover:bg-sand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand md:hidden">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <nav aria-label="Mobile" className="border-t border-sand-200 bg-surface px-4 py-3 md:hidden">
          <ul className="space-y-1">
            {links.map(({ href, label, Icon }) => (
              <li key={href}><Link href={href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-sand-100"><Icon size={16} className="text-brand" /> {label}</Link></li>
            ))}
            <li className="pt-1"><Link href="/profile" onClick={() => setOpen(false)} className="flex items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white">{t(lang, 'launch')} <ArrowRight size={15} /></Link></li>
          </ul>
        </nav>
      )}
    </header>
  );
}

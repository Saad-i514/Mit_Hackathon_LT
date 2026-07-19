import Link from 'next/link';

const STAGES = [
  { href: '/profile', label: '1 · Profile' },
  { href: '/understand', label: '2 · Understand' },
  { href: '/prepare', label: '3 · Prepare' },
];

export default function JourneyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ink text-paper">
      <nav aria-label="Journey stages" className="flex gap-1 bg-slate border-b border-rule px-4 py-2 text-sm">
        <Link href="/" className="px-3 py-1.5 text-rule hover:text-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-paper rounded">RealDoor</Link>
        <span aria-hidden className="text-rule py-1.5">/</span>
        {STAGES.map((s) => (
          <Link key={s.href} href={s.href}
            className="px-3 py-1.5 font-mono uppercase tracking-wide text-rule hover:text-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-paper rounded min-h-[24px]">
            {s.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}

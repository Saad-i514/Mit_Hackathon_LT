'use client';
import { usePathname } from 'next/navigation';
import { CircleDot, MapPin } from 'lucide-react';

const NAMES: Record<string, string> = { '/profile': 'Profile', '/understand': 'Understand', '/prepare': 'Prepare' };

export default function TopBar() {
  const path = usePathname();
  const name = NAMES[path] ?? 'Journey';
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-sand-200 bg-surface/90 px-6 py-3 backdrop-blur">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
        <span className="text-sand-500">RealDoor</span>
        <span className="text-sand-300" aria-hidden>/</span>
        <span className="font-semibold text-ink">{name}</span>
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-full border border-sand-200 bg-sand-50 px-2.5 py-1 text-xs text-sand-700 sm:flex">
          <MapPin size={12} className="text-brand" /> Boston-Cambridge-Quincy, MA-NH
        </span>
        <span className="flex items-center gap-1.5 rounded-full border border-seal/30 bg-seal-soft px-2.5 py-1 text-xs font-medium text-seal">
          <CircleDot size={12} /> Session active
        </span>
      </div>
    </header>
  );
}

'use client';
import { useLang, type Lang } from '@/lib/i18n';

export default function LangToggle({ dark = false }: { dark?: boolean }) {
  const [lang, setLang] = useLang();
  return (
    <div className={`flex items-center gap-0.5 rounded-full border p-0.5 text-[11px] font-semibold ${dark ? 'border-white/15' : 'border-sand-300 bg-surface'}`} role="group" aria-label="Language">
      {(['en', 'es'] as Lang[]).map((l) => (
        <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
          className={`rounded-full px-2 py-0.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${lang === l ? (dark ? 'bg-brand text-white' : 'bg-ink text-sand-50') : (dark ? 'text-sand-400 hover:text-sand-200' : 'text-sand-600 hover:text-ink')}`}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

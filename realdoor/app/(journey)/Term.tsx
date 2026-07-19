'use client';
import { useState, useRef, useEffect } from 'react';
import { HelpCircle } from 'lucide-react';
import { useLang } from '@/lib/i18n';

// Plain-language glossary — no jargon left unexplained. Definitions are informational only and
// deliberately avoid any eligibility language.
export const GLOSSARY: Record<string, string> = {
  ami: 'Area Median Income — the midpoint income for the area, set each year by HUD. Affordable-housing limits are a percentage of it.',
  band: 'An income limit set at a percentage of Area Median Income (e.g. the 60% band). Different programs use different bands.',
  threshold: 'The published income limit your annual income is compared against. Here it is the 60% band for your household size.',
  annualize: 'Turning a per-paycheck amount into a yearly total — for example, biweekly pay multiplied by 26 pay periods.',
  freshness: 'How recent a document is. In this simulation a document is current if dated within 60 days of 2026-07-18 (on or after 2026-05-19).',
  hmfa: 'HUD Metro FMR Area — the metro region HUD uses to set these limits. Here it is Boston-Cambridge-Quincy, MA-NH.',
  readiness: 'Whether your documents look present, current, consistent, and traceable — a document-readiness state, not an eligibility decision.',
  comparison: 'How your annual income lines up with the published limit: at or below it, or above it. It is a fact about a number, not a decision about you.',
  evidence: 'The exact spot on the page a value was read from — taken from the document’s text or OCR, never guessed by the AI.',
};

const GLOSSARY_ES: Record<string, string> = {
  ami: 'Ingreso Medio del Área — el ingreso medio del área, fijado cada año por HUD. Los límites de vivienda asequible son un porcentaje de él.',
  band: 'Un límite de ingreso fijado como porcentaje del Ingreso Medio del Área (p. ej. la banda del 60%). Cada programa usa bandas distintas.',
  threshold: 'El límite de ingreso publicado con el que se compara tu ingreso anual. Aquí es la banda del 60% para el tamaño de tu hogar.',
  annualize: 'Convertir un monto por cheque en un total anual — por ejemplo, el pago quincenal multiplicado por 26 periodos.',
  freshness: 'Qué tan reciente es un documento. En esta simulación un documento es vigente si tiene fecha dentro de 60 días de 2026-07-18 (en o después de 2026-05-19).',
  hmfa: 'Área HUD Metro FMR — la región metropolitana que HUD usa para fijar estos límites. Aquí es Boston-Cambridge-Quincy, MA-NH.',
  readiness: 'Si tus documentos se ven presentes, vigentes, consistentes y rastreables — un estado de preparación documental, no una decisión de elegibilidad.',
  comparison: 'Cómo se alinea tu ingreso anual con el límite publicado: en o por debajo, o por encima. Es un hecho sobre un número, no una decisión sobre ti.',
  evidence: 'El punto exacto de la página de donde se leyó un valor — tomado del texto del documento o del OCR, nunca adivinado por la IA.',
};

export default function Term({ k, children }: { k: keyof typeof GLOSSARY | string; children: React.ReactNode }) {
  const [lang] = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const def = (lang === 'es' ? GLOSSARY_ES[k] : undefined) ?? GLOSSARY[k];
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  if (!def) return <>{children}</>;
  return (
    <span ref={ref} className="relative inline-flex items-center">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="inline-flex items-center gap-0.5 border-b border-dotted border-sand-500 text-inherit hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        {children}<HelpCircle size={11} className="text-sand-500" aria-hidden />
      </button>
      {open && (
        <span role="tooltip" className="absolute bottom-full left-0 z-30 mb-1 w-64 rounded-lg border border-sand-200 bg-surface p-2.5 text-left text-xs font-normal leading-relaxed text-sand-700 shadow-lg">
          {def}
        </span>
      )}
    </span>
  );
}

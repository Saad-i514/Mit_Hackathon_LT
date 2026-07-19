'use client';
import { useEffect, useState } from 'react';

export type Lang = 'en' | 'es';

// Language state: auto-detect from the browser, override with a global toggle, persist in localStorage.
export function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setLangState] = useState<Lang>('en');
  useEffect(() => {
    const saved = localStorage.getItem('rd_lang') as Lang | null;
    const auto: Lang = (navigator.language || '').toLowerCase().startsWith('es') ? 'es' : 'en';
    setLangState(saved ?? auto);
    const on = (e: Event) => setLangState((e as CustomEvent<Lang>).detail);
    window.addEventListener('rd_lang', on as EventListener);
    return () => window.removeEventListener('rd_lang', on as EventListener);
  }, []);
  const setLang = (l: Lang) => { localStorage.setItem('rd_lang', l); window.dispatchEvent(new CustomEvent('rd_lang', { detail: l })); setLangState(l); };
  return [lang, setLang];
}

type Dict = Record<string, string>;
const EN: Dict = {
  badge: 'Challenge 03 · RealPage × Hack-Nation',
  launch: 'Launch app', start_profile: 'Start your profile', ask_rules: 'Ask about the rules',
  nav_profile: 'Profile', nav_understand: 'Understand', nav_prepare: 'Prepare', nav_guarantees: 'Guarantees',
  hero_a: 'Know where you stand', hero_em: 'before', hero_b: 'you apply.',
  hero_sub: 'A renter-side copilot that reads your documents, explains the rules with citations, runs the exact income math against published HUD limits, and prepares a packet you control. You confirm every value. A qualified human decides.',
  stat_precision: 'Field precision', stat_span: 'Span-locator accuracy', stat_adv: 'Adversarial tests', stat_verdicts: 'Eligibility verdicts',
  journey: 'The journey', guarantees_title: 'Built on four guarantees',
  s1t: 'Profile', s1d: 'Add household documents. We extract allowlisted fields, show exactly where each value sits on the page, and you confirm or correct every one before anything downstream runs.',
  s2t: 'Understand', s2d: 'Ask about LIHTC / Section 42 income qualification. Answers cite the frozen 2026 rule corpus with effective dates. Decision questions are deflected, never answered.',
  s3t: 'Prepare', s3d: 'See what is missing or expired against the checklist, then download a readiness packet you fully control. No send path exists anywhere in the product.',
  g1t: 'Evidence, not assertions', g1d: 'Every value points to a real rectangle on the page — from the PDF text layer or OCR, never the model.',
  g2t: 'Deterministic math', g2d: 'A pure calculator produces every number against published HUD limits. The model never computes.',
  g3t: 'Structurally verdict-free', g3d: 'The output schema has no eligible / score / rank field. It cannot render a decision by construction.',
  g4t: 'Private by default', g4d: 'Field values are encrypted at rest; names and addresses stay out of logs and off the packet unless you opt in.',
  closing: 'RealDoor never determines eligibility — it never approves, denies, scores, or ranks anyone. It compares your confirmed income to a published number. Only the property or housing authority decides.',
};
const ES: Dict = {
  badge: 'Reto 03 · RealPage × Hack-Nation',
  launch: 'Abrir la app', start_profile: 'Crear tu perfil', ask_rules: 'Pregunta sobre las reglas',
  nav_profile: 'Perfil', nav_understand: 'Entender', nav_prepare: 'Preparar', nav_guarantees: 'Garantías',
  hero_a: 'Conoce tu situación', hero_em: 'antes', hero_b: 'de aplicar.',
  hero_sub: 'Un copiloto para el inquilino que lee tus documentos, explica las reglas con citas, calcula el ingreso exacto frente a los límites publicados de HUD y prepara un paquete que tú controlas. Tú confirmas cada valor. Una persona calificada decide.',
  stat_precision: 'Precisión de campos', stat_span: 'Precisión de evidencia', stat_adv: 'Pruebas adversarias', stat_verdicts: 'Veredictos de elegibilidad',
  journey: 'El recorrido', guarantees_title: 'Construido sobre cuatro garantías',
  s1t: 'Perfil', s1d: 'Agrega documentos del hogar. Extraemos los campos permitidos, mostramos exactamente dónde está cada valor en la página, y tú confirmas o corriges cada uno antes de continuar.',
  s2t: 'Entender', s2d: 'Pregunta sobre la calificación de ingresos de LIHTC / Sección 42. Las respuestas citan el corpus de reglas de 2026 con fechas de vigencia. Las preguntas de decisión se desvían, nunca se responden.',
  s3t: 'Preparar', s3d: 'Ve qué falta o está vencido según la lista, y descarga un paquete de preparación que controlas por completo. No existe ninguna ruta de envío en el producto.',
  g1t: 'Evidencia, no afirmaciones', g1d: 'Cada valor apunta a un rectángulo real en la página — de la capa de texto del PDF o del OCR, nunca del modelo.',
  g2t: 'Cálculo determinista', g2d: 'Una calculadora pura produce cada número frente a los límites publicados de HUD. El modelo nunca calcula.',
  g3t: 'Sin veredicto por diseño', g3d: 'El esquema de salida no tiene campo de elegible / puntaje / rango. No puede emitir una decisión por construcción.',
  g4t: 'Privado por defecto', g4d: 'Los valores se cifran en reposo; nombres y direcciones quedan fuera de los registros y del paquete salvo que tú lo elijas.',
  closing: 'RealDoor nunca determina la elegibilidad — nunca aprueba, niega, puntúa ni clasifica a nadie. Compara tu ingreso confirmado con un número publicado. Solo la propiedad o la autoridad de vivienda decide.',
};

const DICTS: Record<Lang, Dict> = { en: EN, es: ES };
export const t = (lang: Lang, key: string): string => DICTS[lang][key] ?? DICTS.en[key] ?? key;

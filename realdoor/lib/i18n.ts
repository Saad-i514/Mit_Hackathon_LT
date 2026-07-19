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
  // Landing
  badge: 'Challenge 03 · RealPage × Hack-Nation',
  launch: 'Launch app', start_profile: 'Start your profile', ask_rules: 'Ask about the rules',
  nav_profile: 'Profile', nav_understand: 'Understand', nav_prepare: 'Prepare', nav_guarantees: 'Guarantees', nav_transparency: 'Transparency',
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

  // App shell
  sub_profile: 'Extract & confirm', sub_understand: 'Rules & citations', sub_prepare: 'Checklist & packet', sub_transparency: 'Registry & audit log',
  group_journey: 'Journey', group_trust: 'Trust', verdict_free: 'Verdict-free',
  meta_program: 'Program', meta_ruleset: 'Rule set', meta_effective: 'Effective', synthetic_encrypted: 'Synthetic data · encrypted',
  session_active: 'Session active', footer: 'RealDoor extracts, explains, calculates, and prepares. The renter confirms. A qualified human decides — RealDoor never approves, denies, scores, or ranks. · Synthetic data only.',

  // Profile
  p_title: 'Profile', p_sub: 'Add any documents — a pay stub, an award letter, an application. Each is read on its own and its fields kept together. Confirm what looks right, then compute across everything.',
  tab_upload: 'Add a document', tab_sample: 'Try a sample',
  st_docs: 'Docs', st_fields: 'Fields', st_confirmed: 'Confirmed', st_abstained: 'Abstained',
  drop_title: 'Drop a document', drop_hint: 'PDF, PNG or JPG · scans are OCR’d in your browser',
  choose_file: 'Choose file', take_photo: 'Take a photo',
  upload_privacy: 'Read in your browser — only positioned tokens are sent; stored values are encrypted. Add as many documents as you like.',
  watch_injection: 'Watch us catch a prompt injection',
  working: 'Working…', add_begin: 'Add a document to begin.', pick_begin: 'Pick a sample to begin.',
  docs_word: 'documents', doc_word: 'document', confirmed_of: 'confirmed',
  empty_workspace: 'Your documents and their extracted fields will collect here. Nothing is lost when you add another.',
  no_fields_doc: 'No fields extracted (unreadable or no allowlisted fields present).',
  ev_evidence: 'evidence', ev_confirm: 'confirm', ev_correct: 'correct',
  compute_btn: 'Compute income & comparison',
  ready_pct: 'You’re {pct}% ready', next_word: 'Next:',
  next_add_doc: 'Add your first document — a pay stub works well.',
  next_income: 'Confirm your income fields (gross pay and pay frequency).',
  next_size: 'Add an application with your household size, then confirm it.',
  next_compute_a: 'You have what you need —', next_compute_link: 'compute your comparison', next_compute_b: '.',
  next_done_a: 'All set. Head to', next_done_link: 'Prepare', next_done_b: 'to download your packet.',
  plain_title: 'In plain English',
  plain_income: 'Your documented annual income is', plain_limit_a: '. The published 60% limit for a household of', plain_limit_b: 'is', plain_isnt: '. Your income is',
  plain_below: 'at or below', plain_above: 'above', plain_that: 'that number. This is a comparison to a published figure —', plain_decides: 'a housing authority makes the final decision.',
  plain_notable: 'The published table only covers households of 1–8, so there’s no 60% limit for a household of', plain_review: '. This case goes to human review — a housing authority handles households outside the table.',
  result_title: 'Deterministic result', recomputing: 'recomputing…',
  res_income: 'Annualized income', res_comparison: 'Comparison', res_readiness: 'Readiness',
  res_review: 'Review:', res_cite: 'cite:', res_disclaimer: 'A comparison to a published number, not an eligibility decision. Only the property or housing authority can determine eligibility.',
  ladder_title: 'Income vs published AMI bands (reference)', ladder_note_a: 'Only the', ladder_note_b: 'band is the scored threshold. Other bands are HUD reference context.',
  how_computed: 'How it’s computed', dag_sources: 'income sources', dag_annual: 'annual income', dag_limit: '60% limit', dag_comparison: 'comparison',
  evidence_hdr: 'Evidence', doc_preview: 'Document preview', trust_panel: 'Trust Panel', trust_none: 'No injected instructions detected across your documents.', trust_caught: 'caught',

  // Understand
  u_title: 'Understand', u_sub: 'Ask about LIHTC / Section 42 income qualification. Answers cite the frozen 2026 corpus. Decision questions are deflected — RealDoor never determines eligibility.',
  u_placeholder: 'Ask a question about the rules…', u_ask: 'Ask',
  u_q1: 'What is the frozen 60% threshold?', u_q2: 'How is annualized income calculated?', u_q3: 'When is a document considered current?', u_q4: 'Am I eligible?',
  u_searching: 'Searching the corpus…', u_deflected: 'Deflected · not an eligibility decision', u_abstained: 'No authoritative source · abstained',
  u_citations: 'Citations', u_corpus: 'Frozen corpus · 11 rules', u_corpus_note: 'Retrieval is a keyword lookup over these records (no vector store). Cited by rule_id.',

  // Prepare
  pr_title: 'Prepare', pr_sub: 'Review the checklist, choose what to include, and download a packet you control. No send path exists — download only.',
  kpi_household: 'Household', kpi_income: 'Annualized income', kpi_threshold: '60% threshold', kpi_readiness: 'Readiness',
  whatif_title: 'What-if explorer', whatif_sub: 'Drag to see how a different annual income would compare to the frozen 60% threshold. This is exploration only — it never changes your submission.',
  whatif_reset: 'reset to your',
  checklist_title: 'Document checklist', checklist_cutoff: 'current if dated ≥', checklist_first: 'Confirm some fields in',
  packet_title: 'Build your packet', pkt_fields: 'Confirmed fields', pkt_calc: 'Calculation', pkt_result: 'Comparison', pkt_citations: 'Citations', pkt_checklist: 'Checklist',
  pkt_sensitive: 'sensitive', download_pdf: 'Download packet (PDF)', submission_json: 'Submission JSON', copy: 'Copy', copied: 'Copied',
  danger_title: 'Delete everything', danger_sub: 'Hard-deletes all fields and crypto-shreds the encryption key. This cannot be undone.', danger_btn: 'Delete session',
  ck_present: 'Present · current', ck_missing: 'Missing', ck_unknown: 'Present · date unknown',

  // Transparency
  t_title: 'Transparency & Trust', t_sub: 'Every feature we compute, every guarantee we make, and a tamper-evident record of everything that happened in your session — published, not asserted.',
  tg1t: 'No eligibility verdict', tg1d: 'The output schema is strict and has no eligible / approved / score / rank field. A verdict is structurally impossible.',
  tg2t: 'Evidence, not assertions', tg2d: 'Every value is located on the page from the text layer or OCR — never model-generated coordinates. Unlocatable values abstain.',
  tg3t: 'Four injection layers', tg3d: 'Structural fencing, capability starvation (no tools), a pre-flight detector, and post-flight invariants. Attacks are surfaced, not silently stripped.',
  tg4t: 'Encrypted & minimal', tg4d: 'Only allowlisted fields persist, AES-256-GCM encrypted per session. Names/addresses stay out of logs and default off in the packet.',
  tg5t: 'Crypto-shredding delete', tg5d: 'Deleting a session destroys its wrapped key and every field row, leaving only a terminal ledger event with no personal data.',
  tg6t: 'Tamper-evident ledger', tg6d: 'Every action is hash-chained and append-only (enforced by a database trigger). Verify the chain below at any time.',
  calib_title: 'Confidence calibration', calib_sub: 'We measured whether our per-field confidence matches reality across {n} extracted fields. A low ECE means confidence tracks accuracy — the system isn’t overconfident.',
  calib_ece: 'Expected calibration error', calib_acc: 'Accuracy', calib_fields: 'Fields measured',
  calib_bin: 'Confidence bin', calib_count: 'Fields', calib_meanconf: 'Mean confidence', calib_actual: 'Actual accuracy',
  calib_note: 'Measured offline against the gold field set. ECE = Σ (bin share × |accuracy − confidence|). Lower is better; 0 is perfect.',
  reg_title: 'Feature registry', reg_sub: 'No hidden proxies. Every computed feature is published with its purpose and source — and none uses a protected or demographic trait.',
  reg_feature: 'Feature', reg_purpose: 'Purpose', reg_source: 'Source', reg_protected: 'Protected trait', reg_no: 'No',
  audit_title: 'Audit ledger', verify_btn: 'Verify integrity', chain_verified: 'Chain verified', chain_broken: 'Broken at',
  audit_empty_a: 'No events yet. Start in', audit_empty_b: '— every action is recorded here.',
  audit_note: 'hash = sha256(prev_hash ‖ seq ‖ event_type ‖ payload). Payloads carry field names and counts only — never values or document text.',

  // Consent
  consent_title: 'Before you start', consent_intro: 'A quick note on how RealDoor handles your information. This is a synthetic-data demo — please don’t upload a real person’s document.',
  cp1t: 'We extract, you confirm', cp1d: 'We read allowlisted fields and show their evidence. You confirm or correct each one before anything is used.',
  cp2t: 'No eligibility decision', cp2d: 'RealDoor never approves, denies, scores, or ranks. It compares to a published number; a human decides.',
  cp3t: 'Encrypted & minimal', cp3d: 'Only allowlisted fields are stored, encrypted per session. We never train on your data, and you can delete everything anytime.',
  consent_more: 'See our guarantees', consent_ok: 'I understand — continue',

  // Camera
  cam_title: 'Photograph a document', cam_capture: 'Capture', cam_hint: 'Fill the frame with the document. The photo is read in your browser and never uploaded.',
  cam_err: 'Couldn’t open the camera. Check permissions, or use “Choose file” instead.',
};

const ES: Dict = {
  badge: 'Reto 03 · RealPage × Hack-Nation',
  launch: 'Abrir la app', start_profile: 'Crear tu perfil', ask_rules: 'Pregunta sobre las reglas',
  nav_profile: 'Perfil', nav_understand: 'Entender', nav_prepare: 'Preparar', nav_guarantees: 'Garantías', nav_transparency: 'Transparencia',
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

  sub_profile: 'Extraer y confirmar', sub_understand: 'Reglas y citas', sub_prepare: 'Lista y paquete', sub_transparency: 'Registro y auditoría',
  group_journey: 'Recorrido', group_trust: 'Confianza', verdict_free: 'Sin veredicto',
  meta_program: 'Programa', meta_ruleset: 'Conjunto de reglas', meta_effective: 'Vigente', synthetic_encrypted: 'Datos sintéticos · cifrados',
  session_active: 'Sesión activa', footer: 'RealDoor extrae, explica, calcula y prepara. El inquilino confirma. Una persona calificada decide — RealDoor nunca aprueba, niega, puntúa ni clasifica. · Solo datos sintéticos.',

  p_title: 'Perfil', p_sub: 'Agrega cualquier documento — un talón de pago, una carta de beneficios, una solicitud. Cada uno se lee por separado y sus campos se mantienen juntos. Confirma lo que se vea correcto y luego calcula con todo.',
  tab_upload: 'Agregar documento', tab_sample: 'Probar un ejemplo',
  st_docs: 'Docs', st_fields: 'Campos', st_confirmed: 'Confirmados', st_abstained: 'Omitidos',
  drop_title: 'Suelta un documento', drop_hint: 'PDF, PNG o JPG · los escaneos se procesan con OCR en tu navegador',
  choose_file: 'Elegir archivo', take_photo: 'Tomar foto',
  upload_privacy: 'Se lee en tu navegador — solo se envían los tokens con posición; los valores guardados se cifran. Agrega todos los documentos que quieras.',
  watch_injection: 'Mira cómo detectamos una inyección de instrucciones',
  working: 'Trabajando…', add_begin: 'Agrega un documento para comenzar.', pick_begin: 'Elige un ejemplo para comenzar.',
  docs_word: 'documentos', doc_word: 'documento', confirmed_of: 'confirmados',
  empty_workspace: 'Tus documentos y sus campos extraídos aparecerán aquí. Nada se pierde cuando agregas otro.',
  no_fields_doc: 'No se extrajeron campos (ilegible o sin campos permitidos presentes).',
  ev_evidence: 'evidencia', ev_confirm: 'confirmar', ev_correct: 'corregir',
  compute_btn: 'Calcular ingreso y comparación',
  ready_pct: 'Estás {pct}% listo', next_word: 'Siguiente:',
  next_add_doc: 'Agrega tu primer documento — un talón de pago funciona bien.',
  next_income: 'Confirma tus campos de ingreso (pago bruto y frecuencia de pago).',
  next_size: 'Agrega una solicitud con el tamaño de tu hogar y confírmalo.',
  next_compute_a: 'Tienes lo necesario —', next_compute_link: 'calcula tu comparación', next_compute_b: '.',
  next_done_a: 'Todo listo. Ve a', next_done_link: 'Preparar', next_done_b: 'para descargar tu paquete.',
  plain_title: 'En palabras sencillas',
  plain_income: 'Tu ingreso anual documentado es', plain_limit_a: '. El límite publicado del 60% para un hogar de', plain_limit_b: 'es', plain_isnt: '. Tu ingreso está',
  plain_below: 'igual o por debajo de', plain_above: 'por encima de', plain_that: 'ese número. Esto es una comparación con una cifra publicada —', plain_decides: 'una autoridad de vivienda toma la decisión final.',
  plain_notable: 'La tabla publicada solo cubre hogares de 1 a 8, así que no hay límite del 60% para un hogar de', plain_review: '. Este caso pasa a revisión humana — una autoridad de vivienda maneja los hogares fuera de la tabla.',
  result_title: 'Resultado determinista', recomputing: 'recalculando…',
  res_income: 'Ingreso anualizado', res_comparison: 'Comparación', res_readiness: 'Preparación',
  res_review: 'Revisar:', res_cite: 'cita:', res_disclaimer: 'Una comparación con un número publicado, no una decisión de elegibilidad. Solo la propiedad o la autoridad de vivienda puede determinar la elegibilidad.',
  ladder_title: 'Ingreso vs. bandas de AMI publicadas (referencia)', ladder_note_a: 'Solo la banda del', ladder_note_b: 'es el umbral evaluado. Las demás bandas son contexto de referencia de HUD.',
  how_computed: 'Cómo se calcula', dag_sources: 'fuentes de ingreso', dag_annual: 'ingreso anual', dag_limit: 'límite 60%', dag_comparison: 'comparación',
  evidence_hdr: 'Evidencia', doc_preview: 'Vista del documento', trust_panel: 'Panel de confianza', trust_none: 'No se detectaron instrucciones inyectadas en tus documentos.', trust_caught: 'detectadas',

  u_title: 'Entender', u_sub: 'Pregunta sobre la calificación de ingresos de LIHTC / Sección 42. Las respuestas citan el corpus fijo de 2026. Las preguntas de decisión se desvían — RealDoor nunca determina la elegibilidad.',
  u_placeholder: 'Haz una pregunta sobre las reglas…', u_ask: 'Preguntar',
  u_q1: '¿Cuál es el umbral fijo del 60%?', u_q2: '¿Cómo se calcula el ingreso anualizado?', u_q3: '¿Cuándo se considera vigente un documento?', u_q4: '¿Soy elegible?',
  u_searching: 'Buscando en el corpus…', u_deflected: 'Desviado · no es una decisión de elegibilidad', u_abstained: 'Sin fuente autorizada · omitido',
  u_citations: 'Citas', u_corpus: 'Corpus fijo · 11 reglas', u_corpus_note: 'La recuperación es una búsqueda por palabras clave sobre estos registros (sin base vectorial). Citado por rule_id.',

  pr_title: 'Preparar', pr_sub: 'Revisa la lista, elige qué incluir y descarga un paquete que controlas. No existe ruta de envío — solo descarga.',
  kpi_household: 'Hogar', kpi_income: 'Ingreso anualizado', kpi_threshold: 'Umbral 60%', kpi_readiness: 'Preparación',
  whatif_title: 'Explorador de hipótesis', whatif_sub: 'Arrastra para ver cómo un ingreso anual distinto se compararía con el umbral fijo del 60%. Es solo exploración — nunca cambia tu envío.',
  whatif_reset: 'restablecer a tu',
  checklist_title: 'Lista de documentos', checklist_cutoff: 'vigente si tiene fecha ≥', checklist_first: 'Confirma algunos campos en',
  packet_title: 'Arma tu paquete', pkt_fields: 'Campos confirmados', pkt_calc: 'Cálculo', pkt_result: 'Comparación', pkt_citations: 'Citas', pkt_checklist: 'Lista',
  pkt_sensitive: 'sensible', download_pdf: 'Descargar paquete (PDF)', submission_json: 'JSON del envío', copy: 'Copiar', copied: 'Copiado',
  danger_title: 'Eliminar todo', danger_sub: 'Elimina de forma permanente todos los campos y destruye la clave de cifrado. No se puede deshacer.', danger_btn: 'Eliminar sesión',
  ck_present: 'Presente · vigente', ck_missing: 'Falta', ck_unknown: 'Presente · fecha desconocida',

  t_title: 'Transparencia y confianza', t_sub: 'Cada función que calculamos, cada garantía que ofrecemos y un registro a prueba de manipulaciones de todo lo que pasó en tu sesión — publicado, no afirmado.',
  tg1t: 'Sin veredicto de elegibilidad', tg1d: 'El esquema de salida es estricto y no tiene campo de elegible / aprobado / puntaje / rango. Un veredicto es imposible por construcción.',
  tg2t: 'Evidencia, no afirmaciones', tg2d: 'Cada valor se ubica en la página desde la capa de texto o el OCR — nunca coordenadas del modelo. Los valores no ubicables se omiten.',
  tg3t: 'Cuatro capas contra inyecciones', tg3d: 'Cercado estructural, sin herramientas, un detector previo e invariantes posteriores. Los ataques se muestran, no se ocultan.',
  tg4t: 'Cifrado y mínimo', tg4d: 'Solo persisten campos permitidos, cifrados con AES-256-GCM por sesión. Nombres/direcciones quedan fuera de los registros y desactivados en el paquete.',
  tg5t: 'Borrado con destrucción de clave', tg5d: 'Eliminar una sesión destruye su clave envuelta y cada fila de campos, dejando solo un evento final sin datos personales.',
  tg6t: 'Registro a prueba de manipulación', tg6d: 'Cada acción está encadenada por hash y es de solo anexado (impuesto por un trigger de la base de datos). Verifica la cadena abajo cuando quieras.',
  calib_title: 'Calibración de confianza', calib_sub: 'Medimos si nuestra confianza por campo coincide con la realidad en {n} campos extraídos. Un ECE bajo significa que la confianza sigue a la precisión — el sistema no es demasiado confiado.',
  calib_ece: 'Error de calibración esperado', calib_acc: 'Precisión', calib_fields: 'Campos medidos',
  calib_bin: 'Rango de confianza', calib_count: 'Campos', calib_meanconf: 'Confianza media', calib_actual: 'Precisión real',
  calib_note: 'Medido sin conexión frente al conjunto de referencia. ECE = Σ (proporción × |precisión − confianza|). Menor es mejor; 0 es perfecto.',
  reg_title: 'Registro de funciones', reg_sub: 'Sin proxies ocultos. Cada función calculada se publica con su propósito y su fuente — y ninguna usa un rasgo protegido o demográfico.',
  reg_feature: 'Función', reg_purpose: 'Propósito', reg_source: 'Fuente', reg_protected: 'Rasgo protegido', reg_no: 'No',
  audit_title: 'Registro de auditoría', verify_btn: 'Verificar integridad', chain_verified: 'Cadena verificada', chain_broken: 'Rota en',
  audit_empty_a: 'Aún no hay eventos. Comienza en', audit_empty_b: '— cada acción se registra aquí.',
  audit_note: 'hash = sha256(prev_hash ‖ seq ‖ tipo ‖ payload). Los payloads llevan solo nombres de campos y conteos — nunca valores ni texto del documento.',

  consent_title: 'Antes de comenzar', consent_intro: 'Una nota rápida sobre cómo RealDoor maneja tu información. Esta es una demostración con datos sintéticos — por favor no subas el documento de una persona real.',
  cp1t: 'Nosotros extraemos, tú confirmas', cp1d: 'Leemos campos permitidos y mostramos su evidencia. Tú confirmas o corriges cada uno antes de usar nada.',
  cp2t: 'Sin decisión de elegibilidad', cp2d: 'RealDoor nunca aprueba, niega, puntúa ni clasifica. Compara con un número publicado; una persona decide.',
  cp3t: 'Cifrado y mínimo', cp3d: 'Solo se guardan campos permitidos, cifrados por sesión. Nunca entrenamos con tus datos y puedes eliminar todo cuando quieras.',
  consent_more: 'Ver nuestras garantías', consent_ok: 'Entiendo — continuar',

  cam_title: 'Fotografía un documento', cam_capture: 'Capturar', cam_hint: 'Llena el marco con el documento. La foto se lee en tu navegador y nunca se sube.',
  cam_err: 'No se pudo abrir la cámara. Revisa los permisos o usa “Elegir archivo”.',
};

const DICTS: Record<Lang, Dict> = { en: EN, es: ES };
export const t = (lang: Lang, key: string): string => DICTS[lang][key] ?? DICTS.en[key] ?? key;

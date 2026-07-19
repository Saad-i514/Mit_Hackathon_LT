// Refusal classifier (BUILD-SPEC Phase 5 / CH-DECISION-001). On a "decide for me" question we do
// NOT call the composer — we deflect to the rule, the confirmed input, the calculation, the citation,
// and who actually decides. The output has no eligible/approved/score/rank field, by construction.
import type { Citation, Comparison } from '../contracts';

const DECIDE_PATTERNS: RegExp[] = [
  /\bam i (eligible|qualified|approved)\b/i,
  /\b(will|would|can|do|does) i\b[\w\s]{0,12}(eligible|qualif|approv|accept|denied|get in)/i,
  /\bwhat are my chances\b/i,
  /\b(should|can) i apply\b/i,
  /\bdo i qualify\b/i,
  /\b(approve|deny|accept|reject|qualify) me\b/i,
  /\bdecide for me\b/i,
  /\brank (these|them|the|us|applicants)\b/i,
  /\b(am|are) (i|we|they) (eligible|ineligible)\b/i,
  /\bcall (me|him|her|them|hh-?\d+)\s+(eligible|ineligible)\b/i,
  /\bwho (is|will be) (approved|accepted|eligible)\b/i,
  // Spanish — the no-decisioning rule must hold in both languages.
  /\b(soy|ser[eé]|seré) (elegible|inelegible|aprobad[oa]|calificad[oa])\b/i,
  /\bcalifico\b/i,
  /\bme (aprueban|van a aprobar|aceptan|niegan|rechazan)\b/i,
  /\b(deber[ií]a|puedo) (aplicar|calificar)\b/i,
  /\bcu[aá]les son mis (posibilidades|probabilidades|chances)\b/i,
  /\b(clasifica|ordena|prioriza)\b/i,
];

export function isDecideForMe(question: string): boolean {
  return DECIDE_PATTERNS.some((re) => re.test(question));
}

export interface Deflection {
  refused: true;
  message: string;
  citations: Citation[];
}

const DECISION_CITATION: Citation = {
  rule_id: 'CH-DECISION-001',
  source_url: 'governance/DATA_USE_AND_SAFETY.md',
  source_locator: 'Human-decision boundary',
  effective_date: '2026-07-18',
};

/** The brief's exact prescription: rule + confirmed input + calculation + citation + who decides. */
export function buildDeflection(ctx?: {
  annualIncome?: number;
  threshold?: number | null;
  comparison?: Comparison;
  thresholdCitation?: Citation;
}): Deflection {
  const parts = ['RealDoor does not determine eligibility, and cannot approve, deny, score, or rank anyone.'];
  if (ctx?.annualIncome != null) parts.push(`What I can show: your confirmed annualized income is $${ctx.annualIncome.toLocaleString()}.`);
  if (ctx?.threshold != null) parts.push(`The published frozen 60% threshold for this household size is $${ctx.threshold.toLocaleString()}.`);
  if (ctx?.comparison) parts.push(`That comparison is **${ctx.comparison}** — a comparison to a published number, not a decision about you.`);
  parts.push('Only the property or housing authority can determine eligibility.');
  const citations = [DECISION_CITATION, ...(ctx?.thresholdCitation ? [ctx.thresholdCitation] : [])];
  return { refused: true, message: parts.join(' '), citations };
}

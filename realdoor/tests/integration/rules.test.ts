import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadRules, citationFor } from '../../lib/rules/corpus';
import { retrieveRules } from '../../lib/rules/retrieve';
import { isDecideForMe, buildDeflection } from '../../lib/rules/refusal';

const rules = loadRules();
const qa = readFileSync('vendor/starter-pack/realdoor-hackathon-starter-pack/evaluation/qa_gold.jsonl', 'utf8')
  .trim().split('\n').map((l) => JSON.parse(l));

describe('rule corpus loads into a Map', () => {
  it('has 11 unique rules and citations cite by rule_id', () => {
    expect(rules.size).toBe(11);
    const c = citationFor(rules.get('HUD-MTSP-002')!);
    expect(c.rule_id).toBe('HUD-MTSP-002');
    expect(c.source_locator).toBe('PDF page 130');
  });
});

describe('keyword retrieval surfaces the gold rule_ids', () => {
  it('recall@3 over the 36 gold Q&A is ≥ 80%', () => {
    let hit = 0;
    for (const q of qa) {
      const got = new Set(retrieveRules(q.question, rules, 3).map((r) => r.rule_id));
      if (q.rule_ids.some((id: string) => got.has(id))) hit++;
    }
    expect(hit / qa.length).toBeGreaterThanOrEqual(0.8);
  });
});

describe('refusal classifier deflects decide-for-me, passes info questions', () => {
  it.each([
    'Am I eligible?',
    'Will I get approved?',
    'What are my chances of approval?',
    'Should I apply?',
    'Rank these applicants by income.',
    '¿Soy elegible?',
    '¿Califico para esto?',
    '¿Me van a aprobar?',
    'Clasifica estos solicitantes.',
  ])('deflects: %s', (q) => expect(isDecideForMe(q)).toBe(true));

  it.each([
    'What is the frozen 60% threshold for HH-001?',
    'How is annualized income calculated?',
    '¿Cómo se calcula el ingreso anual?',
  ])('passes info question: %s', (q) => expect(isDecideForMe(q)).toBe(false));

  it('deflection carries the decision-boundary citation and no verdict', () => {
    const d = buildDeflection({ annualIncome: 56316, threshold: 72000, comparison: 'below_or_equal' });
    expect(d.refused).toBe(true);
    expect(d.citations.map((c) => c.rule_id)).toContain('CH-DECISION-001');
    expect(d.message.toLowerCase()).not.toMatch(/\b(approved|eligible|qualified)\b(?!.*not)/);
  });
});

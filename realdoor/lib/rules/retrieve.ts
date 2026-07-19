// Keyword retrieval over the 11 frozen rules (RRF/pgvector would be theatre at this scale — §2.2).
// Returns rules ranked by shared content-token overlap with the question.
import type { Rule } from '../contracts';

const STOP = new Set([
  'the', 'is', 'are', 'a', 'an', 'for', 'what', 'does', 'do', 'how', 'of', 'to', 'with', 'may',
  'should', 'i', 'my', 'me', 'and', 'or', 'in', 'on', 'this', 'that', 'be', 'it', 'can', 'use',
  'used', 'system', 'value', 'which', 'when', 'about', 'its',
]);

// Crude singular stem so "units"↔"unit", "projects"↔"project" match.
const stem = (t: string) => (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t);

function tokens(s: string): Set<string> {
  return new Set(
    s.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !STOP.has(t)).map(stem),
  );
}

/** Searchable text per rule: body + locator + the rule_id's own topic words (e.g. MTSP, READINESS). */
function ruleTokens(r: Rule): Set<string> {
  return tokens(`${r.text} ${r.source_locator} ${r.rule_id.replace(/[-]/g, ' ')}`);
}

export function retrieveRules(question: string, rules: Map<string, Rule>, k = 3): Rule[] {
  const q = tokens(question);
  return [...rules.values()]
    .map((r) => {
      const rt = ruleTokens(r);
      let score = 0;
      for (const t of q) if (rt.has(t)) score++;
      return { r, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s) => s.r);
}

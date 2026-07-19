// Rules corpus loaded into a Map<rule_id, Rule> — no vector store (PACK-INTEGRATION-ADDENDUM §2.2).
// The frozen corpus is the ONLY authority for scored output; cite by rule_id.
import { readFileSync } from 'node:fs';
import { RuleSchema, type Rule, type Citation } from '../contracts';

const SEED = 'db/seed/rule_corpus.jsonl';

export function loadRules(path: string = SEED): Map<string, Rule> {
  const rows = readFileSync(path, 'utf8').trim().split('\n').filter(Boolean)
    .map((l) => RuleSchema.parse(JSON.parse(l)));
  const ids = rows.map((r) => r.rule_id);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate rule_id in corpus');
  return new Map(rows.map((r) => [r.rule_id, r]));
}

export function citationFor(rule: Rule): Citation {
  return {
    rule_id: rule.rule_id,
    source_url: rule.source_url,
    source_locator: rule.source_locator,
    effective_date: rule.effective_date,
  };
}

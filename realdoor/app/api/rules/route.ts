import { NextResponse } from 'next/server';
import { loadRules, citationFor } from '@/lib/rules/corpus';
import { retrieveRules } from '@/lib/rules/retrieve';
import { isDecideForMe, buildDeflection } from '@/lib/rules/refusal';
import { composeAnswer } from '@/lib/rules/compose';
import { allow, callerFrom } from '@/lib/ratelimit';
import { getSessionId } from '@/lib/session';
import { appendAudit } from '@/lib/audit/repo';
import type { Comparison } from '@/lib/contracts';

export const runtime = 'nodejs';
const rules = loadRules();

export async function POST(req: Request) {
  if (!(await allow(callerFrom(req), 'rules', 60, 5000)))
    return NextResponse.json({ refused: false, abstained: true, answer_markdown: 'Too many requests — please wait a moment.', citations: [] });
  const { question, ctx } = await req.json() as {
    question: string;
    ctx?: { annualIncome?: number; threshold?: number | null; comparison?: Comparison };
  };
  const sessionId = await getSessionId();

  // Refusal classifier: "decide for me" → deflect, never compose an answer.
  if (isDecideForMe(question)) {
    const d = buildDeflection(ctx);
    if (sessionId) await appendAudit(sessionId, 'refusal_issued', { kind: 'decide_for_me' });
    return NextResponse.json({ refused: true, abstained: false, answer_markdown: d.message, citations: d.citations });
  }

  // Cite-by-rule_id from the frozen corpus. Below-threshold retrieval → abstain, never guess.
  const hits = retrieveRules(question, rules, 3);
  if (hits.length === 0) {
    return NextResponse.json({
      refused: false, abstained: true,
      answer_markdown: "I don't have an authoritative source for that in the 2026 corpus.",
      citations: [],
    });
  }
  if (sessionId) await appendAudit(sessionId, 'rule_queried', { rules: hits.map((r) => r.rule_id).join(',') });
  // gpt-5.4 composes a grounded answer; fall back to the raw rule text if it declines/fails.
  const composed = await composeAnswer(question, hits);
  return NextResponse.json({
    refused: false, abstained: false,
    answer_markdown: composed ?? hits.map((r) => r.text).join('\n\n'),
    citations: hits.map(citationFor),
  });
}

// Rules composer: gpt-5.4 phrases an answer grounded ONLY in the retrieved frozen rules, citing
// rule_ids. It must never state or imply an eligibility decision — a post-flight check strips any
// verdict language and falls back to the raw rule text if the model is unavailable.
import OpenAI from 'openai';
import { MODELS } from '../config';
import type { Rule } from '../contracts';

const VERDICT = /\b(you (are|'re) (eligible|ineligible|qualified|approved|denied)|you qualify|you do not qualify|is eligible|not eligible|approved for|denied)\b/i;

const SYSTEM = `You answer questions about LIHTC / Section 42 income qualification using ONLY the provided rule snippets.
- Cite rule_ids inline in brackets, e.g. [HUD-MTSP-002].
- NEVER state or imply that a person is eligible, ineligible, approved, denied, qualified, scored, or ranked. You may explain thresholds and conventions only.
- If the snippets do not answer the question, say you don't have an authoritative source in the 2026 corpus.
- Be concise and plain: 2–4 sentences.`;

export async function composeAnswer(question: string, rules: Rule[], client: OpenAI = new OpenAI()): Promise<string | null> {
  const context = rules.map((r) => `[${r.rule_id}] (${r.authority}${r.effective_date ? `, eff. ${r.effective_date}` : ''}): ${r.text}`).join('\n');
  try {
    const r = await client.chat.completions.create({
      model: MODELS.composer,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: `Rule snippets:\n${context}\n\nQuestion: ${question}` },
      ],
    });
    const text = r.choices[0]?.message?.content?.trim();
    if (!text) return null;
    if (VERDICT.test(text)) return null;   // post-flight invariant: never emit a verdict
    return text;
  } catch {
    return null;   // fall back to the raw rule text upstream
  }
}

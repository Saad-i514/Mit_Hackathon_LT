// Span Locator. The model returns {field, value} and NEVER coordinates. We recover the bbox by
// fuzzy-matching the normalised value against the token sequence. No match → abstain (drop the field).
// "A value you cannot point to on the page is not a value you accept."
import type { Token } from '../ocr/tokens';
import type { BBox } from '../contracts';
import { unionBox } from '../ocr/span';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface SpanResult {
  bbox: BBox | null;
  quality: number;   // 0..1; incorporates OCR confidence of the matched tokens
}

/**
 * Locate `value` within `tokens`. Short values (≤2 normalised chars, e.g. household size "1") must
 * match a whole token exactly — otherwise "1" would hit the first digit anywhere on the page.
 */
export function locateValue(value: string | number | null, tokens: Token[]): SpanResult {
  if (value == null) return { bbox: null, quality: 0 };
  const target = norm(String(value));
  if (!target) return { bbox: null, quality: 0 };

  const pages = [...new Set(tokens.map((t) => t.page))];
  for (const page of pages) {
    const pageToks = tokens.filter((t) => t.page === page);

    if (target.length <= 2) {
      const exact = pageToks.find((t) => norm(t.text) === target);
      if (exact) return { bbox: exact.bbox, quality: exact.ocrConfidence ?? 1 };
      continue;
    }

    // Build a normalised page string with each token's char range, then substring-match.
    let s = '';
    const spans: { tok: Token; start: number; end: number }[] = [];
    for (const tok of pageToks) {
      const n = norm(tok.text);
      if (!n) continue;
      spans.push({ tok, start: s.length, end: s.length + n.length });
      s += n;
    }
    const idx = s.indexOf(target);
    if (idx >= 0) {
      const end = idx + target.length;
      const matched = spans.filter((sp) => sp.end > idx && sp.start < end).map((sp) => sp.tok);
      if (matched.length) {
        const conf = Math.min(...matched.map((t) => t.ocrConfidence ?? 1));
        return { bbox: unionBox(matched.map((t) => t.bbox)), quality: conf };
      }
    }
  }
  return { bbox: null, quality: 0 };  // abstain
}

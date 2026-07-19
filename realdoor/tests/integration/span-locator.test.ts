import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { extractPdfTokens } from '../../lib/ocr/tokens';
import { locateValue } from '../../lib/extraction/span-locator';
import { goldToTopLeft, locatedCorrectly } from '../../lib/ocr/span';

const PACK = 'vendor/starter-pack/realdoor-hackathon-starter-pack';
const gold = readFileSync(`${PACK}/synthetic_documents/gold/document_gold.jsonl`, 'utf8')
  .trim().split('\n').map((l) => JSON.parse(l));

describe('Span Locator against gold bboxes (digital docs)', () => {
  it('locates HH-001-D01 person_name "Mara North" on the page', async () => {
    const doc = gold.find((d) => d.document_id === 'HH-001-D01')!;
    const tokens = await extractPdfTokens(new Uint8Array(readFileSync(`${PACK}/synthetic_documents/documents/${doc.file_name}`)));
    const f = doc.fields.find((x: { field: string }) => x.field === 'person_name')!;
    const res = locateValue(f.value, tokens);
    expect(res.bbox).not.toBeNull();
    expect(locatedCorrectly(res.bbox!, goldToTopLeft(f.bbox, f.page, doc.page_size_points[1]))).toBe(true);
  });

  it('abstains (no bbox) for a value not present on the page', async () => {
    const doc = gold.find((d) => d.document_id === 'HH-001-D01')!;
    const tokens = await extractPdfTokens(new Uint8Array(readFileSync(`${PACK}/synthetic_documents/documents/${doc.file_name}`)));
    expect(locateValue('Zzyzx Nonexistent 99999', tokens).bbox).toBeNull();
  });

  it('overall accuracy over located fields is ≥ 90%', async () => {
    let located = 0, hit = 0;
    for (const doc of gold) {
      if (doc.rasterized) continue;
      const tokens = await extractPdfTokens(new Uint8Array(readFileSync(`${PACK}/synthetic_documents/documents/${doc.file_name}`)));
      for (const f of doc.fields) {
        const res = locateValue(f.value, tokens);
        if (!res.bbox) continue;
        located++;
        if (locatedCorrectly(res.bbox, goldToTopLeft(f.bbox, f.page, doc.page_size_points[1]))) hit++;
      }
    }
    expect(hit / located).toBeGreaterThanOrEqual(0.9);
  });
});

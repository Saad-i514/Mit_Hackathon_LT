import { describe, it, expect } from 'vitest';
import { goldToTopLeft, bboxWithin } from '../../lib/ocr/span';

// The coordinate trap: gold boxes are pdf_points_bottom_left_origin; pdfjs is top-left.
// Anchored to HH-001-D01 person_name [40, 648, 94.01, 662] on a 612×792 page.
describe('goldToTopLeft (bottom-left → top-left)', () => {
  it('converts HH-001-D01 person_name correctly', () => {
    const box = goldToTopLeft([40, 648, 94.01, 662], 1, 792);
    expect(box.x).toBeCloseTo(40, 5);
    expect(box.y).toBeCloseTo(792 - 662, 5);   // 130
    expect(box.w).toBeCloseTo(54.01, 5);
    expect(box.h).toBeCloseTo(14, 5);
    expect(box.page).toBe(1);
  });

  it('bboxWithin tolerates ≤2px drift and rejects more', () => {
    const a = goldToTopLeft([40, 648, 94.01, 662], 1, 792);
    expect(bboxWithin(a, { ...a, x: a.x + 1.5 })).toBe(true);
    expect(bboxWithin(a, { ...a, x: a.x + 3 })).toBe(false);
    expect(bboxWithin(a, { ...a, page: 2 })).toBe(false);
  });
});

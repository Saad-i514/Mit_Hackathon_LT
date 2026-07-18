import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  annualize, annualizeSources, round2, thresholdForSize, compareToThreshold, type MtspSeed,
} from '../../lib/calc';

// Mirrors starter/tests/test_calculate.py so our port matches the reference implementation.
describe('annualize (parity with calculate.py)', () => {
  it('weekly 1200 → 62400', () => expect(annualize(1200, 'weekly')).toBe(62400));
  it('biweekly 2000 → 52000', () => expect(annualize(2000, 'biweekly')).toBe(52000));
  it('semimonthly, monthly, annual multipliers', () => {
    expect(annualize(1000, 'semimonthly')).toBe(24000);
    expect(annualize(1000, 'monthly')).toBe(12000);
    expect(annualize(50000, 'annual')).toBe(50000);
  });
  it('rounds to 2dp', () => expect(annualize(1083.33, 'monthly')).toBe(round2(1083.33 * 12)));
  it('rejects negative amounts', () => expect(() => annualize(-1, 'weekly')).toThrow());
  it('rejects unknown frequency', () => expect(() => annualize(1, 'yearly' as never)).toThrow());
});

describe('annualizeSources (CH-INCOME-001: sum recurring sources)', () => {
  it('sums independently documented sources', () => {
    expect(annualizeSources([{ amount: 1000, frequency: 'monthly' }, { amount: 500, frequency: 'monthly' }]))
      .toBe(18000);
  });
});

describe('threshold lookup + comparison (incl. no_frozen_threshold)', () => {
  const seed = JSON.parse(readFileSync('db/seed/mtsp-2026-boston-quincy.json', 'utf8')) as MtspSeed;

  it('size 1 threshold is 72000', () => expect(thresholdForSize(seed, 1)).toBe(72000));
  it('size 9 has no frozen threshold', () => expect(thresholdForSize(seed, 9)).toBeNull());
  it('below_or_equal at the boundary', () => expect(compareToThreshold(72000, 72000)).toBe('below_or_equal'));
  it('above when over', () => expect(compareToThreshold(72001, 72000)).toBe('above'));
  it('no_frozen_threshold when threshold missing', () => expect(compareToThreshold(50000, null)).toBe('no_frozen_threshold'));

  it('threshold is monotonic across household sizes 1..8', () => {
    for (let s = 2; s <= 8; s++) {
      expect(thresholdForSize(seed, s)!).toBeGreaterThan(thresholdForSize(seed, s - 1)!);
    }
  });
});

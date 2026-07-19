import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { thresholdForSize, compareToThreshold, type MtspSeed } from '../../lib/calc';
import { deriveReadiness, isExpired, isCurrent, representativeDate, type ReadinessFindings } from '../../lib/readiness';

const PACK = 'vendor/starter-pack/realdoor-hackathon-starter-pack';
const seed = JSON.parse(readFileSync('db/seed/mtsp-2026-boston-quincy.json', 'utf8')) as MtspSeed;
const checklists = JSON.parse(readFileSync(`${PACK}/evaluation/application_checklists.json`, 'utf8'));
const goldDocs = readFileSync(`${PACK}/synthetic_documents/gold/document_gold.jsonl`, 'utf8')
  .trim().split('\n').map((l) => JSON.parse(l));

/** Real employment-letter document_date per household (undefined when the letter isn't present). */
function employmentLetterDate(householdId: string): string | undefined {
  const doc = goldDocs.find((d) => d.household_id === householdId && d.document_type === 'employment_letter');
  return doc?.fields.find((f: { field: string }) => f.field === 'document_date')?.value;
}

// Scenario-level findings that only extraction can detect (Phase 2 will produce these).
const CONFLICT_HH = new Set(['HH-002']);   // pay-stub totals disagree
const GIG_HH = new Set(['HH-004']);        // uncorroborated gig income

describe('calculation + threshold against application_checklists.json', () => {
  for (const hh of checklists) {
    it(`${hh.household_id}: threshold + comparison match gold`, () => {
      const threshold = thresholdForSize(seed, hh.household_size);
      expect(threshold).toBe(hh.frozen_60_percent_threshold);
      expect(compareToThreshold(hh.expected_annualized_income, threshold)).toBe(hh.comparison);
    });
  }
});

describe('freshness uses real gold dates (cutoff 2026-05-19)', () => {
  it('HH-005 employment letter (2026-04-14) is expired', () => {
    expect(employmentLetterDate('HH-005')).toBe('2026-04-14');
    expect(isExpired('2026-04-14')).toBe(true);
  });
  it('HH-001 employment letter (2026-07-06) is current', () => {
    expect(isCurrent(employmentLetterDate('HH-001')!)).toBe(true);
  });
  it('representativeDate takes the most recent dated field, ignores pay_period_start', () => {
    const stub = new Map([['pay_period_start', '2026-01-01'], ['pay_period_end', '2026-06-23'], ['pay_date', '2026-06-27']]);
    expect(representativeDate(stub)).toBe('2026-06-27');
    expect(isCurrent(representativeDate(stub)!)).toBe(true);
    const oldStub = new Map([['pay_date', '2026-03-01'], ['pay_period_end', '2026-03-08']]);
    expect(isExpired(representativeDate(oldStub)!)).toBe(true);
    expect(representativeDate(new Map([['gross_pay', '2000']]))).toBeUndefined(); // no date → can't assess
  });
});

describe('readiness reasoning matches gold status + reasons', () => {
  for (const hh of checklists) {
    it(`${hh.household_id}: ${hh.expected_readiness_status}`, () => {
      const letterDate = employmentLetterDate(hh.household_id);
      const findings: ReadinessFindings = {
        payStubTotalsConflict: CONFLICT_HH.has(hh.household_id),
        gigIncomeUncorroborated: GIG_HH.has(hh.household_id),
        employmentLetterExpired: letterDate !== undefined && isExpired(letterDate),
        otherDocumentExpired: false, // no gold household has a stale non-employment document
      };
      const got = deriveReadiness(findings);
      expect(got.status).toBe(hh.expected_readiness_status);
      expect(got.reasons.sort()).toEqual([...hh.expected_review_reasons].sort());
    });
  }

  it('a stale non-employment document forces NEEDS_REVIEW with DOCUMENT_EXPIRED', () => {
    const got = deriveReadiness({ payStubTotalsConflict: false, gigIncomeUncorroborated: false, employmentLetterExpired: false, otherDocumentExpired: true });
    expect(got.status).toBe('NEEDS_REVIEW');
    expect(got.reasons).toContain('DOCUMENT_EXPIRED');
  });
});

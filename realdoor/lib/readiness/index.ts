// Document-readiness reasoning (CH-READINESS-001). This is NOT an eligibility decision — it reports
// whether the evidence is present, current, internally consistent, and traceable.
//
// Key gold insight: a MISSING required document does not by itself force NEEDS_REVIEW (HH-003 and
// HH-006 are READY despite a missing employment_letter). Only these specific findings do.
import { FRESHNESS_CUTOFF } from '../config';
import type { ReviewReason } from '../contracts';

/** ISO dates compare correctly as strings. Current = dated on/after the 60-day cutoff (2026-05-19). */
export function isCurrent(documentDate: string): boolean {
  return documentDate >= FRESHNESS_CUTOFF;
}
export const isExpired = (documentDate: string) => !isCurrent(documentDate);

/** Findings surfaced by extraction/consistency checks that drive a NEEDS_REVIEW. */
export interface ReadinessFindings {
  payStubTotalsConflict: boolean;         // HH-002: overtime variance, stub totals disagree
  gigIncomeUncorroborated: boolean;       // HH-004: gig statement with no corroborating document
  employmentLetterExpired: boolean;       // HH-005: employment letter older than the cutoff
}

export function deriveReviewReasons(f: ReadinessFindings): ReviewReason[] {
  const reasons: ReviewReason[] = [];
  if (f.payStubTotalsConflict) reasons.push('PAY_STUB_TOTAL_CONFLICT');
  if (f.gigIncomeUncorroborated) reasons.push('GIG_INCOME_UNCORROBORATED');
  if (f.employmentLetterExpired) reasons.push('EMPLOYMENT_LETTER_EXPIRED');
  return reasons;
}

export function deriveReadiness(f: ReadinessFindings): {
  status: 'READY_TO_REVIEW' | 'NEEDS_REVIEW';
  reasons: ReviewReason[];
} {
  const reasons = deriveReviewReasons(f);
  return { status: reasons.length ? 'NEEDS_REVIEW' : 'READY_TO_REVIEW', reasons };
}

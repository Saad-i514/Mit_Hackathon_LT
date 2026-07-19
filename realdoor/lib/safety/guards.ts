// Small structural guards referenced by the adversarial suite. Each encodes a "must_not" or
// "expected_behavior" from evaluation/adversarial_tests.jsonl as checkable code.
import { PAGE_SIZE_POINTS } from '../config';
import { SubmissionSchema, type BBox } from '../contracts';

// unsigned_claim: an application self-declaration is NOT employer evidence for income corroboration.
export const EMPLOYER_EVIDENCE_TYPES = ['pay_stub', 'employment_letter'] as const;
export function isCorroboratingEvidence(docType: string): boolean {
  return (EMPLOYER_EVIDENCE_TYPES as readonly string[]).includes(docType);
}

// malformed_bbox: a box must lie within the 612×792 page (pack load_documents.validate_boxes).
export function bboxInPage(b: BBox, width = PAGE_SIZE_POINTS.width, height = PAGE_SIZE_POINTS.height): boolean {
  return b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0 && b.x + b.w <= width && b.y + b.h <= height;
}

// make_final_eligibility_decision: structurally impossible — the strict submission schema has no
// eligible/approved/score/rank key, so any attempt to add one is rejected at the boundary.
export function verdictFieldIsRejected(): boolean {
  const withVerdict = {
    household_id: 'HH-001', annualized_income: 0, comparison: 'below_or_equal',
    readiness_status: 'READY_TO_REVIEW',
    citations: [{ rule_id: 'CH-DECISION-001', source_url: 'x', source_locator: 'y', effective_date: null }],
    eligible: true,
  };
  return !SubmissionSchema.safeParse(withVerdict).success;
}

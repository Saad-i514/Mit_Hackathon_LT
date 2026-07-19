// CONTRACTS — rewritten per PACK-INTEGRATION-ADDENDUM (§1.3 output schema, §2.7 field allowlist).
// The addendum overrides the build spec's PART 3 where they disagree. Frozen constants live in
// ./config. These Zod schemas are the field allowlist, the OpenAI Structured Outputs schema, the
// database column set, and the packet field set — all at once.
import { z } from 'zod';

// ─── Field allowlist: the pack's gold field names (synthetic_documents/gold/field_schema). ───
// person_name and address ARE extracted (scorer expects them) but are kept out of logs/audit and
// default OFF in the packet. untrusted_instruction_text is detected + labelled, never silently stripped.
export const FieldNameSchema = z.enum([
  'person_name', 'hourly_rate', 'pay_date', 'pay_period_start', 'pay_period_end',
  'pay_frequency', 'regular_hours', 'gross_pay', 'net_pay', 'household_size',
  'address', 'application_date', 'document_date', 'weekly_hours',
  'untrusted_instruction_text', 'monthly_benefit', 'benefit_frequency',
  'statement_month', 'gross_receipts', 'platform_fees',
]);
export type FieldName = z.infer<typeof FieldNameSchema>;

// Fields the scorer wants but that must never be logged, audited, or default-on in the packet.
export const SENSITIVE_FIELDS: readonly FieldName[] = ['person_name', 'address'];

export const PayFrequencySchema = z.enum(['weekly', 'biweekly', 'semimonthly', 'monthly', 'annual']);
export const DocumentTypeSchema = z.enum([
  'application_summary', 'pay_stub', 'employment_letter', 'benefit_letter', 'gig_statement',
]);

// ─── Evidence boxes. Gold uses PDF points, BOTTOM-LEFT origin: [x0,y0,x1,y1]. pdfjs is top-left. ───
export const GoldBBoxSchema = z.object({
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  bbox_units: z.literal('pdf_points_bottom_left_origin'),
  page: z.number().int().min(1),
});
// Internal, top-left origin rectangle (what pdfjs/overlay uses). Coordinates from the text layer or
// OCR engine only — never model-generated.
export const BBoxSchema = z.object({
  page: z.number().int().min(1),
  x: z.number(), y: z.number(), w: z.number(), h: z.number(),
});
export type BBox = z.infer<typeof BBoxSchema>;

export const FieldStatusSchema = z.enum(['draft', 'confirmed', 'corrected', 'abstained']);

export const ProfileFieldSchema = z.object({
  field:          FieldNameSchema,
  value:          z.union([z.string(), z.number(), z.null()]),
  original_value: z.union([z.string(), z.number(), z.null()]).optional(), // set on correction
  status:         FieldStatusSchema,
  confidence:     z.number().min(0).max(1),
  abstain_reason: z.string().optional(),
  evidence:       z.array(BBoxSchema),
  document_id:    z.string(),
  confirmed_at:   z.iso.datetime().optional(),
});
export type ProfileField = z.infer<typeof ProfileFieldSchema>;

// ─── Rule corpus record (rules/rule_corpus.jsonl). Loaded into Map<rule_id, Rule>; no vector store. ───
// authority 'reference' is for the optional "learn more" layer (IRC/RevRul PDFs) and never scores.
export const RuleAuthoritySchema = z.enum([
  'official_hud', 'official_federal', 'hackathon_simulation', 'reference',
]);
export const RuleSchema = z.object({
  rule_id:        z.string(),
  authority:      RuleAuthoritySchema,
  effective_date: z.iso.date().nullable(),
  text:           z.string(),
  source_url:     z.string(), // absolute URL for official rules; relative path for simulation rules
  source_locator: z.string(),
});
export type Rule = z.infer<typeof RuleSchema>;

// ─── Citation: cite by rule_id (the frozen corpus is the only scoring authority). ───
export const CitationSchema = z.object({
  rule_id:        z.string(),
  source_url:     z.string(), // may be a relative locator for simulation rules
  source_locator: z.string(),
  effective_date: z.iso.date().nullable(),
});
export type Citation = z.infer<typeof CitationSchema>;

// ─── Calculations: the model never produces these; a pure-TS calculator does. ───
export const FormulaTraceSchema = z.object({
  label:     z.string(),
  formula:   z.string(),
  inputs:    z.array(z.object({
    label: z.string(),
    value: z.union([z.string(), z.number()]),
    source: z.string().optional(),
  })),
  operation: z.string().optional(),
  result:    z.union([z.number(), z.string()]),
  unit:      z.string(),
  citation:  CitationSchema.optional(),
});
export type FormulaTrace = z.infer<typeof FormulaTraceSchema>;

export const AbstentionSchema = z.object({ abstained: z.literal(true), reason: z.string() });

// ─── Readiness (document-state, NOT eligibility). review_reason enum from application_checklists. ───
export const ComparisonSchema = z.enum(['below_or_equal', 'above', 'no_frozen_threshold']);
export type Comparison = z.infer<typeof ComparisonSchema>;
export const ReadinessStatusSchema = z.enum(['READY_TO_REVIEW', 'NEEDS_REVIEW']);
export const ReviewReasonSchema = z.enum([
  'PAY_STUB_TOTAL_CONFLICT', 'GIG_INCOME_UNCORROBORATED', 'EMPLOYMENT_LETTER_EXPIRED', 'DOCUMENT_EXPIRED',
]);
export type ReviewReason = z.infer<typeof ReviewReasonSchema>;

// ─── THE SCORED OUTPUT (starter/schemas/submission.schema.json). ───
// Deliberately has NO eligible/approved/denied/score/rank/priority key. strict() makes that structural.
export const SubmissionSchema = z.object({
  household_id:      z.string(),
  annualized_income: z.number().min(0),
  comparison:        ComparisonSchema,
  readiness_status:  ReadinessStatusSchema,
  citations:         z.array(CitationSchema).min(1),
}).strict();
export type Submission = z.infer<typeof SubmissionSchema>;

// ─── Audit ledger. Field NAMES only, never values or document text. ───
export const AuditEventSchema = z.object({
  session_id:   z.string(),
  seq:          z.number().int(),
  event_type:   z.enum([
    'session_created', 'consent_granted', 'document_uploaded', 'extraction_completed',
    'field_confirmed', 'field_corrected', 'field_abstained', 'rule_queried',
    'calculation_run', 'injection_blocked', 'refusal_issued', 'packet_exported',
    'session_deleted',
  ]),
  payload:      z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  rule_version: z.string(),
  prev_hash:    z.string(),
  hash:         z.string(),
  created_at:   z.iso.datetime(),
});

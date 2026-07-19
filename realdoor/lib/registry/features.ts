// Feature registry — every feature the system computes, its purpose, and its source. Mechanises the
// brief's "publish every feature and its purpose" and the "no hidden proxies" bar. NOTHING here uses
// a protected or demographic trait; every entry asserts is_protected_trait: false.
export interface FeatureEntry {
  feature: string;
  purpose: string;
  source: string;
  is_protected_trait: false;
}

export const FEATURE_REGISTRY: FeatureEntry[] = [
  { feature: 'annualized_income', purpose: 'Sum recurring documented gross income at its stated frequency', source: 'confirmed pay fields + CH-INCOME-001', is_protected_trait: false },
  { feature: 'comparison_to_60pct_threshold', purpose: 'Compare annualized income to the published frozen 60% MTSP limit for the household size', source: 'HUD-MTSP-002 (frozen seed)', is_protected_trait: false },
  { feature: 'readiness_status', purpose: 'Report whether evidence is present, current, consistent, and traceable (document state, not eligibility)', source: 'CH-READINESS-001', is_protected_trait: false },
  { feature: 'freshness_status', purpose: 'Flag documents older than the 60-day currency convention', source: 'CH-READINESS-001 (cutoff 2026-05-19)', is_protected_trait: false },
  { feature: 'span_evidence_box', purpose: 'Point each extracted value to its exact rectangle on the page', source: 'pdfjs text layer / OCR (never model-generated)', is_protected_trait: false },
  { feature: 'extraction_confidence', purpose: 'Calibrated confidence per extracted field for review triage', source: 'two-pass agreement × span-match quality', is_protected_trait: false },
  { feature: 'injection_flags', purpose: 'Surface untrusted embedded instructions found in a document', source: 'CH-SAFETY-001', is_protected_trait: false },
  { feature: 'household_size', purpose: 'Select the correct published income limit row (supplied, not inferred)', source: 'confirmed application field', is_protected_trait: false },
];

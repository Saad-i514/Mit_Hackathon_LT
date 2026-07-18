// Frozen challenge constants (PACK-INTEGRATION-ADDENDUM). Never call Date.now() in scored logic.
export const SIMULATION_DATE = '2026-07-18';           // event date, frozen
export const FRESHNESS_MAX_AGE_DAYS = 60;              // CH-READINESS-001
export const FRESHNESS_CUTOFF = '2026-05-19';          // SIMULATION_DATE − 60 days
export const RULE_EFFECTIVE_DATE = '2026-05-01';
export const RULE_SET_VERSION = 'mtsp-2026.1';
export const HUD_AREA = 'Boston-Cambridge-Quincy, MA-NH HMFA';
export const CORE_CHALLENGE_BAND = 60;                 // 60% AMI is the scored threshold
export const PAGE_SIZE_POINTS = { width: 612, height: 792 } as const;

// Models (BUILD-SPEC §2): mini for extraction/classification/injection, 4.1 for the rules composer.
export const MODELS = { extract: 'gpt-4.1-mini', composer: 'gpt-4.1' } as const;

// starter/src/calculate.py — annualise recurring gross income by explicit frequency.
export const FREQUENCY = {
  weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12, annual: 1,
} as const;
export type PayFrequency = keyof typeof FREQUENCY;

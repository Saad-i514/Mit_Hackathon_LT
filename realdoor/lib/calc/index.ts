// Deterministic challenge calculations — ported from starter/src/calculate.py. NOT an eligibility
// engine. The model never runs these; pure TS produces every number. 100% branch coverage target.
import { FREQUENCY, type PayFrequency } from '../config';
import type { Comparison, FormulaTrace, Citation } from '../contracts';

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** annualize(amount, frequency) — mirrors calculate.py exactly. */
export function annualize(amount: number, frequency: PayFrequency): number {
  if (!(frequency in FREQUENCY)) throw new Error(`Unsupported frequency: ${frequency}`);
  if (amount < 0) throw new Error('Amount must be non-negative');
  return round2(amount * FREQUENCY[frequency]);
}

/** CH-INCOME-001: sum independently documented recurring sources; never infer undocumented income. */
export interface IncomeSource { amount: number; frequency: PayFrequency }
export function annualizeSources(sources: IncomeSource[]): number {
  return round2(sources.reduce((t, s) => t + annualize(s.amount, s.frequency), 0));
}

export interface MtspSeed {
  byHouseholdSize: Record<string, { '50': number; '60': number; threshold: number }>;
}

/** The frozen 60% threshold for a household size, or null when the table doesn't cover it (size 9+). */
export function thresholdForSize(seed: MtspSeed, householdSize: number): number | null {
  return seed.byHouseholdSize[String(householdSize)]?.threshold ?? null;
}

/** compare_to_threshold + the pack's no_frozen_threshold branch for uncovered household sizes. */
export function compareToThreshold(annualIncome: number, threshold: number | null): Comparison {
  if (threshold === null) return 'no_frozen_threshold';
  if (annualIncome < 0 || threshold < 0) throw new Error('Values must be non-negative');
  return annualIncome <= threshold ? 'below_or_equal' : 'above';
}

/** FormulaTrace for the ValueCard — every rendered number carries its formula, inputs, and source. */
export function annualIncomeTrace(sources: IncomeSource[]): FormulaTrace {
  return {
    label: 'Annual income',
    formula: 'Σ (gross_per_period × periods_per_year)',
    inputs: sources.map((s, i) => ({
      label: `Source ${i + 1} (${s.frequency})`,
      value: s.amount,
      source: 'confirmed income source',
    })),
    operation: sources.map((s) => `${s.amount} × ${FREQUENCY[s.frequency]}`).join(' + '),
    result: annualizeSources(sources),
    unit: 'USD/year',
  };
}

export function thresholdTrace(seed: MtspSeed, householdSize: number, citation?: Citation): FormulaTrace {
  const limit = thresholdForSize(seed, householdSize);
  return {
    label: '60% MTSP limit (frozen)',
    formula: 'published frozen limit lookup (no calculation)',
    inputs: [{ label: 'Household size', value: householdSize, source: 'confirmed profile field' }],
    result: limit ?? 'no_frozen_threshold',
    unit: 'USD/year',
    citation,
  };
}

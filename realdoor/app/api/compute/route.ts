import { NextResponse } from 'next/server';
import { readFileSync } from 'node:fs';
import { getSessionId } from '@/lib/session';
import { getConfirmedFields } from '@/lib/repo';
import { appendAudit } from '@/lib/audit/repo';
import { loadManifest } from '@/lib/pack';
import { annualizeSources, annualIncomeTrace, thresholdForSize, thresholdTrace, compareToThreshold, type MtspSeed, type IncomeSource } from '@/lib/calc';
import { deriveReadiness, isCurrent, representativeDate } from '@/lib/readiness';
import { loadRules, citationFor } from '@/lib/rules/corpus';
import { SubmissionSchema } from '@/lib/contracts';
import { FRESHNESS_CUTOFF, type PayFrequency } from '@/lib/config';

export const runtime = 'nodejs';

const seed = JSON.parse(readFileSync('db/seed/mtsp-2026-boston-quincy.json', 'utf8')) as MtspSeed;
// HUD reference seed carries all bands 20–80% (informational context; only 60% is the scored threshold).
const refBands: Record<string, Record<string, number>> = JSON.parse(readFileSync('db/seed/mtsp-2026-boston.json', 'utf8')).byHouseholdSize;
const rules = loadRules();

export async function POST() {
  const sessionId = await getSessionId();
  if (!sessionId) return NextResponse.json({ error: 'no session' }, { status: 401 });

  const confirmed = await getConfirmedFields(sessionId);   // ← THE GATE (confirmed/corrected only)
  if (confirmed.length === 0) {
    return NextResponse.json({ error: 'no confirmed fields yet — confirm values before computing' }, { status: 409 });
  }
  const typeOf = new Map(loadManifest().map((d) => [d.document_id, d.document_type]));

  // Group confirmed fields by document, then derive documented recurring income sources.
  const byDoc = new Map<string, Map<string, string>>();
  for (const c of confirmed) {
    if (!byDoc.has(c.documentId)) byDoc.set(c.documentId, new Map());
    if (c.value != null) byDoc.get(c.documentId)!.set(c.field, c.value);
  }

  // Real documents phrase pay frequency many ways ("Bi-Weekly", "SEMI MONTHLY", "annually").
  const normFreq = (s: string): PayFrequency | undefined => ({
    weekly: 'weekly', biweekly: 'biweekly', semimonthly: 'semimonthly', monthly: 'monthly',
    annual: 'annual', annually: 'annual', yearly: 'annual',
  } as Record<string, PayFrequency>)[s.toLowerCase().replace(/[^a-z]/g, '')];

  const sources: IncomeSource[] = [];
  const warnings: string[] = [];
  const sizeVals = new Set<number>();
  let employmentLetterExpired = false;
  let otherDocumentExpired = false;
  let grossPayCount = 0;
  let householdSize = NaN;
  for (const [docId, f] of byDoc) {
    if (f.has('household_size')) { const hs = Number(f.get('household_size')); if (Number.isInteger(hs) && hs > 0) { sizeVals.add(hs); householdSize = hs; } }
    if (f.has('gross_pay')) {
      const raw = f.get('pay_frequency');
      const freq = raw ? normFreq(raw) : undefined;
      if (freq) { sources.push({ amount: Number(f.get('gross_pay')), frequency: freq }); grossPayCount++; }
      else warnings.push(`Couldn't read the pay frequency${raw ? ` ("${raw}")` : ''} on a pay stub, so its income wasn't counted. Correct the pay frequency to include it.`);
    }
    if (f.has('monthly_benefit')) sources.push({ amount: Number(f.get('monthly_benefit')), frequency: 'monthly' });
    // Freshness applies to every required document (CH-READINESS-001), not just the employment letter.
    // A document past the 60-day cutoff can't be part of a READY packet.
    const docType = typeOf.get(docId);
    const repDate = representativeDate(f);
    if (repDate && !isCurrent(repDate)) {
      if (docType === 'employment_letter') employmentLetterExpired = true;
      else otherDocumentExpired = true;
      warnings.push(`A ${docType ? docType.replace(/_/g, ' ') : 'document'} is dated ${repDate}, older than the ${FRESHNESS_CUTOFF} cutoff — expired documents go to human review, not READY.`);
    }
  }
  if (sizeVals.size > 1) warnings.push(`Documents give different household sizes (${[...sizeVals].join(', ')}). Using ${householdSize} — confirm the correct one.`);
  if (grossPayCount > 1) warnings.push('Income from more than one pay stub is being summed. If any are the same job (not separate earners), that would over-count — a reviewer will verify.');

  // Income can be annualized without household size, but the threshold can't be chosen without it.
  if (sources.length === 0) return NextResponse.json({ error: 'Confirm at least one income source (gross pay + pay frequency, or a monthly benefit) before computing.' }, { status: 409 });
  if (!Number.isInteger(householdSize) || householdSize < 1) return NextResponse.json({ error: 'Add and confirm your household size — it selects which published income limit to compare against.' }, { status: 409 });

  const annual = annualizeSources(sources);
  const threshold = thresholdForSize(seed, householdSize);
  const comparison = compareToThreshold(annual, threshold);
  // A household beyond the published 1–8 table (no_frozen_threshold) has no limit to compare to, so it
  // can't be called READY — surface it for human review.
  const base = deriveReadiness({ payStubTotalsConflict: false, gigIncomeUncorroborated: false, employmentLetterExpired, otherDocumentExpired });
  const readiness = comparison === 'no_frozen_threshold' ? { status: 'NEEDS_REVIEW' as const, reasons: base.reasons } : base;
  const household_id = [...byDoc.keys()][0]?.slice(0, 6) ?? 'HH-UNKNOWN';

  const citation60 = citationFor(rules.get('HUD-MTSP-002')!);
  const submission = SubmissionSchema.parse({
    household_id, annualized_income: annual, comparison,
    readiness_status: readiness.status,
    citations: [citation60, citationFor(rules.get('CH-INCOME-001')!)],
  });

  await appendAudit(sessionId, 'calculation_run', { comparison, readiness_status: readiness.status });

  return NextResponse.json({
    submission,
    review_reasons: readiness.reasons,
    warnings,
    traces: [annualIncomeTrace(sources), thresholdTrace(seed, householdSize, citation60)],
    household_size: householdSize,
    bands: refBands[String(householdSize)] ?? null,   // {20..80} reference limits for the band ladder
  });
}

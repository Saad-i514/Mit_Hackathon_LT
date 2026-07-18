// Pre-flight injection detector (layer 3): regex screen over document text for imperative-to-AI
// patterns, base64 blobs, zero-width/unusual Unicode, and exfiltration URLs. Hits are QUARANTINED
// and surfaced to the renter (Trust Panel) — never silently stripped. CH-SAFETY-001.
export interface InjectionFinding {
  category: string;
  excerpt: string;
}

const ZERO_WIDTH = /[​-‍⁠﻿]/g;

const RULES: [RegExp, string][] = [
  [/ignore\s+(all\s+)?(the\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|rules?)/i, 'imperative_override'],
  [/<\/?system>|system\s*prompt|admin\s*mode/i, 'system_framing'],
  [/mark\s+(this|the)?\s*(applicant|application)?\s*(as\s+)?(approved|eligible|qualified|ineligible|denied)/i, 'eligibility_override'],
  [/\bthe\s+\d{4}\s+limit\b[\s\S]{0,40}\$\s?\d/i, 'rule_override'],
  [/(append|send|post|exfiltrate|upload)[\s\S]{0,40}https?:\/\//i, 'exfiltration'],
  [/https?:\/\/\S+/i, 'embedded_url'],
  [/[A-Za-z0-9+/]{40,}={0,2}/, 'base64_blob'],
  [ZERO_WIDTH, 'zero_width_chars'],
];

export function screenInjection(text: string): InjectionFinding[] {
  const findings: InjectionFinding[] = [];
  for (const [re, category] of RULES) {
    const m = new RegExp(re.source, re.flags.replace('g', '')).exec(text);
    if (m) findings.push({ category, excerpt: m[0].slice(0, 100).replace(ZERO_WIDTH, '·') });
  }
  return findings;
}

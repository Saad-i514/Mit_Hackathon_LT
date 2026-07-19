// PII shield — mask NON-allowlisted sensitive data before any text leaves the trust boundary.
// person_name and address ARE allowlisted extraction targets (the scorer expects them), so they are
// deliberately NOT masked here; they are kept out of logs/audit and default-off in the packet instead.
const PATTERNS: [RegExp, string][] = [
  [/\b\d{3}-\d{2}-\d{4}\b/g, '[SSN]'],                         // SSN/ITIN
  [/\b\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g, '[PHONE]'],
  [/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, '[EMAIL]'],
  [/\b\d{9,18}\b/g, '[ACCT]'],                                 // bare long digit runs = account numbers
];

export function maskPII(text: string): string {
  return PATTERNS.reduce((t, [re, repl]) => t.replace(re, repl), text);
}

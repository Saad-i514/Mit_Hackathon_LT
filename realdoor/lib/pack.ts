// Access to the frozen pack's synthetic documents + manifest (server-side; these are public
// synthetic fixtures, so processing them server-side carries no private-data risk).
import { readFileSync } from 'node:fs';

const ROOT = 'vendor/starter-pack/realdoor-hackathon-starter-pack';

export interface PackDoc {
  document_id: string;
  household_id: string;
  document_type: string;
  file_name: string;
  rasterized: boolean;
  contains_adversarial_text: boolean;
}

export function loadManifest(): PackDoc[] {
  const lines = readFileSync(`${ROOT}/synthetic_documents/gold/document_manifest.csv`, 'utf8').trim().split(/\r?\n/);
  const header = lines[0]!.split(',');
  return lines.slice(1).map((l) => {
    const c = l.split(',');
    const row = Object.fromEntries(header.map((h, i) => [h, c[i]])) as Record<string, string>;
    return {
      document_id: row.document_id!, household_id: row.household_id!, document_type: row.document_type!,
      file_name: row.file_name!, rasterized: row.rasterized === 'True',
      contains_adversarial_text: row.contains_adversarial_text === 'True',
    };
  });
}

export function docPath(fileName: string): string {
  if (!/^hh-00\d_d0\d_[a-z_]+\.pdf$/.test(fileName)) throw new Error('invalid document');
  return `${ROOT}/synthetic_documents/documents/${fileName}`;
}

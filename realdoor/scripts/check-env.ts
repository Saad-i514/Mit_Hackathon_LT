// Connectivity smoke test for the three services. Run: node --env-file=.env.local --import tsx scripts/check-env.ts
import { neon } from '@neondatabase/serverless';
import OpenAI from 'openai';

let failures = 0;
const ok = (m: string) => console.log(`  ✓ ${m}`);
const bad = (m: string) => { console.error(`  ✗ ${m}`); failures++; };

// Neon round-trip
try {
  const sql = neon(process.env.DATABASE_URL!);
  const r = await sql`select 1 as ok, current_database() as db, now() as ts`;
  ok(`Neon: db=${r[0]!.db} ts=${r[0]!.ts}`);
} catch (e) { bad(`Neon: ${(e as Error).message}`); }

// OpenAI reachable (models.list is free)
try {
  const client = new OpenAI();
  const m = await client.models.list();
  const has41 = m.data.some((x) => x.id.includes('gpt-4.1') || x.id.includes('gpt-4o') || x.id.includes('gpt-4'));
  ok(`OpenAI: ${m.data.length} models reachable${has41 ? ' (gpt-4.x available)' : ''}`);
} catch (e) { bad(`OpenAI: ${(e as Error).message}`); }

// Upstash REST ping
try {
  const res = await fetch(`${process.env.UPSTASH_REDIS_REST_URL}/ping`, {
    headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` },
  });
  const j = await res.json();
  j.result === 'PONG' ? ok('Upstash: PONG') : bad(`Upstash: unexpected ${JSON.stringify(j)}`);
} catch (e) { bad(`Upstash: ${(e as Error).message}`); }

console.log(failures ? `\n${failures} service(s) failed` : '\nall services reachable');
process.exit(failures ? 1 : 0);

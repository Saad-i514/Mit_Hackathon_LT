// Install the append-only trigger on audit_events and verify UPDATE/DELETE are rejected.
// Run: node --env-file=.env.local --import tsx scripts/db-harden.ts
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { sql } from 'drizzle-orm';

const db = drizzle(neon(process.env.DATABASE_URL!));

const DDL = [
  `CREATE OR REPLACE FUNCTION audit_events_block_mutation() RETURNS trigger AS $$
   BEGIN RAISE EXCEPTION 'audit_events is append-only'; END; $$ LANGUAGE plpgsql;`,
  `DROP TRIGGER IF EXISTS audit_events_no_update_delete ON audit_events;`,
  `CREATE TRIGGER audit_events_no_update_delete
     BEFORE UPDATE OR DELETE ON audit_events
     FOR EACH ROW EXECUTE FUNCTION audit_events_block_mutation();`,
];

for (const stmt of DDL) await db.execute(sql.raw(stmt));
console.log('trigger installed');

// Sentinel row so the FOR EACH ROW trigger has something to fire on.
await db.execute(sql.raw(`
  INSERT INTO audit_events (id, session_id, seq, event_type, payload_json, prev_hash, hash, rule_version)
  VALUES ('__selftest__','__selftest__',0,'session_created','{}','${'0'.repeat(64)}','selftest','mtsp-2026.1')
  ON CONFLICT (id) DO NOTHING;`));

async function expectBlocked(label: string, stmt: string) {
  try { await db.execute(sql.raw(stmt)); console.error(`  ✗ ${label} was NOT blocked`); process.exitCode = 1; }
  catch (e) { console.log(`  ✓ ${label} blocked: ${(e as Error).message.split('\n')[0]}`); }
}
await expectBlocked('UPDATE', `UPDATE audit_events SET hash='x' WHERE id='__selftest__';`);
await expectBlocked('DELETE', `DELETE FROM audit_events WHERE id='__selftest__';`);
console.log('done');

// Drizzle schema. Per PACK-INTEGRATION-ADDENDUM §2.2 the rules corpus is 11 records loaded into a
// Map (no pgvector, no embeddings). Neon holds only sessions, profile fields, and the audit chain.
// The frozen MTSP seed is a JSON loaded in-process — no DB table needed for an 8-row lookup.
import {
  pgTable, text, integer, timestamp, jsonb, boolean, serial, real,
} from 'drizzle-orm/pg-core';

// ─── Anonymous sessions (no auth; opaque token in httpOnly cookie). ───
export const sessions = pgTable('sessions', {
  id:             text('id').primaryKey(),
  dataKeyWrapped: text('data_key_wrapped').notNull(), // per-session AES key, wrapped by master
  consentGranted: boolean('consent_granted').notNull().default(false),
  createdAt:      timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Extracted profile fields (values encrypted; person_name/address never logged). ───
export const profileFields = pgTable('profile_fields', {
  id:               text('id').primaryKey(),
  sessionId:        text('session_id').notNull(),
  documentId:       text('document_id').notNull(),
  field:            text('field').notNull(),   // one of the gold field names (see contracts)
  valueEnc:         text('value_enc'),         // AES-256-GCM envelope; null when abstained
  originalValueEnc: text('original_value_enc'),
  status:           text('status').notNull(),  // draft|confirmed|corrected|abstained
  confidence:       real('confidence').notNull(),
  abstainReason:    text('abstain_reason'),
  evidence:         jsonb('evidence').notNull(), // BBox[] (top-left origin)
  confirmedAt:      timestamp('confirmed_at', { withTimezone: true }),
});

// ─── Hash-chained, append-only audit ledger (UPDATE/DELETE blocked by trigger). ───
export const auditEvents = pgTable('audit_events', {
  id:          text('id').primaryKey(),
  sessionId:   text('session_id').notNull(),
  seq:         integer('seq').notNull(),
  eventType:   text('event_type').notNull(),
  payloadJson: jsonb('payload_json').notNull(), // field NAMES only, never values
  prevHash:    text('prev_hash').notNull(),
  hash:        text('hash').notNull(),
  ruleVersion: text('rule_version').notNull(),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Feature registry (mechanises "publish every feature and its purpose"). ───
export const featureRegistry = pgTable('feature_registry', {
  id:               serial('id').primaryKey(),
  feature:          text('feature').notNull(),
  purpose:          text('purpose').notNull(),
  source:           text('source').notNull(),
  isProtectedTrait: boolean('is_protected_trait').notNull().default(false),
});

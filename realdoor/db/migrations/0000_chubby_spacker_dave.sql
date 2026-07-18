CREATE TABLE "audit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"seq" integer NOT NULL,
	"event_type" text NOT NULL,
	"payload_json" jsonb NOT NULL,
	"prev_hash" text NOT NULL,
	"hash" text NOT NULL,
	"rule_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feature_registry" (
	"id" serial PRIMARY KEY NOT NULL,
	"feature" text NOT NULL,
	"purpose" text NOT NULL,
	"source" text NOT NULL,
	"is_protected_trait" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profile_fields" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"document_id" text NOT NULL,
	"field" text NOT NULL,
	"value_enc" text,
	"original_value_enc" text,
	"status" text NOT NULL,
	"confidence" real NOT NULL,
	"abstain_reason" text,
	"evidence" jsonb NOT NULL,
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"data_key_wrapped" text NOT NULL,
	"consent_granted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

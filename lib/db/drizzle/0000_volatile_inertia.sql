CREATE TABLE "health_profiles" (
	"clerk_user_id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "health_reminders" (
	"clerk_user_id" text PRIMARY KEY NOT NULL,
	"enabled" integer DEFAULT 0 NOT NULL,
	"time" text DEFAULT '08:00' NOT NULL,
	"days" integer[] DEFAULT ARRAY[1, 2, 3, 4, 5]::integer[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pressure_measurements" (
	"id" text NOT NULL,
	"clerk_user_id" text NOT NULL,
	"systolic" integer NOT NULL,
	"diastolic" integer NOT NULL,
	"pulse" integer NOT NULL,
	"measured_at" timestamp with time zone NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pressure_measurements_id_clerk_user_id_pk" PRIMARY KEY("id","clerk_user_id")
);
--> statement-breakpoint
CREATE INDEX "pressure_measurements_user_measured_at_idx" ON "pressure_measurements" USING btree ("clerk_user_id","measured_at");
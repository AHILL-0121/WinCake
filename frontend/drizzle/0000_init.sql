CREATE TABLE "cakes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nickname" text NOT NULL,
	"style" text NOT NULL,
	"owner_token_hash" text NOT NULL,
	"recovery_token_hash" text NOT NULL,
	"timezone" text NOT NULL,
	"reveal_at" timestamp with time zone NOT NULL,
	"referred_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cakes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "flags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cake_id" uuid NOT NULL,
	"win_text" text NOT NULL,
	"sender_name" text,
	"status" text NOT NULL,
	"hold_reason" text,
	"pinned" boolean DEFAULT false NOT NULL,
	"sender_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "flags" ADD CONSTRAINT "flags_cake_id_cakes_id_fk" FOREIGN KEY ("cake_id") REFERENCES "public"."cakes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cakes_reveal_at_idx" ON "cakes" USING btree ("reveal_at");--> statement-breakpoint
CREATE INDEX "flags_cake_status_idx" ON "flags" USING btree ("cake_id","status");
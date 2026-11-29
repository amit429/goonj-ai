-- CreateEnum
CREATE TYPE "DealStep" AS ENUM ('lead', 'talks', 'confirmed', 'draft', 'live', 'paid', 'lost');

-- CreateTable
CREATE TABLE "deals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "brand" TEXT NOT NULL,
    "brand_key" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "step" "DealStep" NOT NULL DEFAULT 'lead',
    "fee_inr" INTEGER,
    "fee_max_inr" INTEGER,
    "scope" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT '',
    "warmth" TEXT NOT NULL DEFAULT '',
    "contact_id" UUID,
    "usage_rights" TEXT NOT NULL DEFAULT '',
    "exclusivity" TEXT NOT NULL DEFAULT '',
    "payment_terms" TEXT NOT NULL DEFAULT '',
    "next_action" TEXT NOT NULL DEFAULT '',
    "next_action_on" DATE,
    "notes" TEXT NOT NULL DEFAULT '',
    "idea_id" UUID,
    "confirmed_at" TIMESTAMPTZ(6),
    "closed_at" TIMESTAMPTZ(6),
    "lost_reason" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_milestones" (
    "id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "due_on" DATE,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "done_on" DATE,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_payments" (
    "id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'full',
    "amount_inr" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'expected',
    "invoice_no" TEXT,
    "invoiced_on" DATE,
    "due_on" DATE,
    "received_on" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_contacts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "brand_key" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "handle" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "last_contact_on" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_events" (
    "id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "said" TEXT,
    "batch_id" UUID,

    CONSTRAINT "deal_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_proposals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "said" TEXT NOT NULL,
    "scope_deal_id" UUID,
    "ops" JSONB NOT NULL,
    "lines" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "snapshot" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applied_at" TIMESTAMPTZ(6),
    "undone_at" TIMESTAMPTZ(6),

    CONSTRAINT "deal_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_cards" (
    "user_id" UUID NOT NULL,
    "items" JSONB NOT NULL DEFAULT '[]',
    "terms" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rate_cards_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE INDEX "deals_user_id_step_idx" ON "deals"("user_id", "step");

-- CreateIndex
CREATE INDEX "deals_user_id_brand_key_idx" ON "deals"("user_id", "brand_key");

-- CreateIndex
CREATE INDEX "deal_milestones_deal_id_idx" ON "deal_milestones"("deal_id");

-- CreateIndex
CREATE INDEX "deal_payments_deal_id_status_idx" ON "deal_payments"("deal_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "deal_contacts_user_id_brand_key_name_key" ON "deal_contacts"("user_id", "brand_key", "name");

-- CreateIndex
CREATE INDEX "deal_events_deal_id_at_idx" ON "deal_events"("deal_id", "at" DESC);

-- CreateIndex
CREATE INDEX "deal_events_batch_id_idx" ON "deal_events"("batch_id");

-- CreateIndex
CREATE INDEX "deal_proposals_user_id_created_at_idx" ON "deal_proposals"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deals" ADD CONSTRAINT "deals_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "deal_contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_milestones" ADD CONSTRAINT "deal_milestones_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_payments" ADD CONSTRAINT "deal_payments_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_contacts" ADD CONSTRAINT "deal_contacts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_events" ADD CONSTRAINT "deal_events_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_proposals" ADD CONSTRAINT "deal_proposals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rate_cards" ADD CONSTRAINT "rate_cards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

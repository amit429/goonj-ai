-- CreateTable
CREATE TABLE "research_briefs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "question" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'planning',
    "error" TEXT,
    "plan" JSONB,
    "stages" JSONB NOT NULL DEFAULT '{}',
    "web" JSONB,
    "sections" JSONB,
    "answer" JSONB,
    "work" JSONB,
    "linked" JSONB NOT NULL DEFAULT '[]',
    "saved" BOOLEAN NOT NULL DEFAULT false,
    "schedule" TEXT,
    "next_run_at" TIMESTAMPTZ(6),
    "last_run_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "research_briefs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "research_briefs_user_id_created_at_idx" ON "research_briefs"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "research_briefs_schedule_next_run_at_idx" ON "research_briefs"("schedule", "next_run_at");

-- AddForeignKey
ALTER TABLE "research_briefs" ADD CONSTRAINT "research_briefs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

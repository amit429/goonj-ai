-- CreateTable
CREATE TABLE "api_calls" (
    "id" UUID NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "provider" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "params" JSONB,
    "outcome" TEXT NOT NULL,
    "status" INTEGER,
    "error_code" TEXT,
    "detail" TEXT,
    "ms" INTEGER NOT NULL DEFAULT 0,
    "bytes" INTEGER,
    "attempt" INTEGER NOT NULL DEFAULT 0,
    "user_id" UUID,
    "report_id" UUID,
    "stage" TEXT,

    CONSTRAINT "api_calls_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "api_calls_at_idx" ON "api_calls"("at" DESC);

-- CreateIndex
CREATE INDEX "api_calls_user_id_at_idx" ON "api_calls"("user_id", "at" DESC);

-- CreateIndex
CREATE INDEX "api_calls_report_id_at_idx" ON "api_calls"("report_id", "at" DESC);

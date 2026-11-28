-- CreateTable
CREATE TABLE "link_reports" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "shortcode" TEXT,
    "username" TEXT,
    "source" "DataSource" NOT NULL,
    "points" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'running',
    "error" TEXT,
    "stages" JSONB NOT NULL DEFAULT '{}',
    "media" JSONB,
    "owner" JSONB,
    "usual" JSONB,
    "comments" JSONB,
    "video" JSONB,
    "compare" JSONB,
    "summary" JSONB,
    "work" JSONB,
    "saved" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "link_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "video_reads" (
    "id" UUID NOT NULL,
    "source" "DataSource" NOT NULL,
    "ig_media_id" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_reads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "link_reports_user_id_created_at_idx" ON "link_reports"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "link_reports_user_id_saved_idx" ON "link_reports"("user_id", "saved");

-- CreateIndex
CREATE UNIQUE INDEX "video_reads_source_ig_media_id_key" ON "video_reads"("source", "ig_media_id");

-- AddForeignKey
ALTER TABLE "link_reports" ADD CONSTRAINT "link_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

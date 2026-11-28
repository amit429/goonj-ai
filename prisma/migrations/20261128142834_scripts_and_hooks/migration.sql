-- AlterTable
ALTER TABLE "ideas" ADD COLUMN     "effort" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "scripts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "idea_id" UUID NOT NULL,
    "duration_s" INTEGER NOT NULL DEFAULT 30,
    "lang" TEXT NOT NULL DEFAULT 'hinglish',
    "hook" TEXT NOT NULL,
    "beats" JSONB NOT NULL DEFAULT '[]',
    "shot_list" JSONB NOT NULL DEFAULT '[]',
    "caption" TEXT NOT NULL DEFAULT '',
    "keywords" TEXT[],
    "hashtags" TEXT[],
    "why" JSONB NOT NULL DEFAULT '{}',
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "scripts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "script_versions" (
    "id" UUID NOT NULL,
    "script_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "change" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "script_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_hooks" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "idea_id" UUID,
    "source" TEXT NOT NULL DEFAULT 'script',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_hooks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "scripts_idea_id_key" ON "scripts"("idea_id");

-- CreateIndex
CREATE INDEX "scripts_user_id_updated_at_idx" ON "scripts"("user_id", "updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "script_versions_script_id_version_key" ON "script_versions"("script_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "saved_hooks_user_id_text_key" ON "saved_hooks"("user_id", "text");

-- AddForeignKey
ALTER TABLE "scripts" ADD CONSTRAINT "scripts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scripts" ADD CONSTRAINT "scripts_idea_id_fkey" FOREIGN KEY ("idea_id") REFERENCES "ideas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "script_versions" ADD CONSTRAINT "script_versions_script_id_fkey" FOREIGN KEY ("script_id") REFERENCES "scripts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_hooks" ADD CONSTRAINT "saved_hooks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

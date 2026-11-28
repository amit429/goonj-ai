-- CreateEnum
CREATE TYPE "DataSource" AS ENUM ('sample', 'hiker');

-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('reel', 'carousel', 'photo');

-- CreateEnum
CREATE TYPE "OnboardingStep" AS ENUM ('instagram', 'profile', 'niche', 'goals', 'voice', 'done');

-- CreateTable
CREATE TABLE "accounts" (
    "id" UUID NOT NULL,
    "ig_user_id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "full_name" TEXT,
    "biography" TEXT,
    "profile_pic_url" TEXT,
    "followers" INTEGER NOT NULL DEFAULT 0,
    "following" INTEGER NOT NULL DEFAULT 0,
    "media_count" INTEGER NOT NULL DEFAULT 0,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "is_business" BOOLEAN NOT NULL DEFAULT false,
    "is_private" BOOLEAN NOT NULL DEFAULT false,
    "category" TEXT,
    "city" TEXT,
    "external_url" TEXT,
    "source" "DataSource" NOT NULL,
    "last_synced_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "posts" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "ig_media_id" TEXT NOT NULL,
    "shortcode" TEXT NOT NULL,
    "type" "MediaType" NOT NULL,
    "taken_at" TIMESTAMPTZ(6) NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "duration_s" DOUBLE PRECISION,
    "audio" TEXT,
    "audio_name" TEXT,
    "thumbnail_url" TEXT,
    "permalink" TEXT NOT NULL,
    "views" INTEGER,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "comments" INTEGER NOT NULL DEFAULT 0,
    "source" "DataSource" NOT NULL,
    "length_bucket" TEXT,
    "weekday" INTEGER NOT NULL,
    "posted_hour" INTEGER NOT NULL,
    "hook_type" TEXT NOT NULL,
    "hook_text" TEXT NOT NULL DEFAULT '',
    "caption_len" INTEGER NOT NULL DEFAULT 0,
    "hashtag_count" INTEGER NOT NULL DEFAULT 0,
    "ratio" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follower_snapshots" (
    "account_id" UUID NOT NULL,
    "captured_on" DATE NOT NULL,
    "followers" INTEGER NOT NULL,

    CONSTRAINT "follower_snapshots_pkey" PRIMARY KEY ("account_id","captured_on")
);

-- CreateTable
CREATE TABLE "competitors" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "added_via" TEXT NOT NULL DEFAULT 'tap',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "competitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_cache" (
    "key" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "fetched_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ttl_s" INTEGER NOT NULL,

    CONSTRAINT "provider_cache_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "creator_profiles" (
    "user_id" UUID NOT NULL,
    "own_account_id" UUID,
    "onboarding_step" "OnboardingStep" NOT NULL DEFAULT 'instagram',
    "first_read" JSONB,
    "niches" JSONB NOT NULL DEFAULT '[]',
    "pillars" JSONB NOT NULL DEFAULT '[]',
    "goals" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "creator_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "accounts_source_ig_user_id_key" ON "accounts"("source", "ig_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_source_username_key" ON "accounts"("source", "username");

-- CreateIndex
CREATE INDEX "posts_account_id_taken_at_idx" ON "posts"("account_id", "taken_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "posts_account_id_ig_media_id_key" ON "posts"("account_id", "ig_media_id");

-- CreateIndex
CREATE UNIQUE INDEX "competitors_user_id_account_id_key" ON "competitors"("user_id", "account_id");

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follower_snapshots" ADD CONSTRAINT "follower_snapshots_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_profiles" ADD CONSTRAINT "creator_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creator_profiles" ADD CONSTRAINT "creator_profiles_own_account_id_fkey" FOREIGN KEY ("own_account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

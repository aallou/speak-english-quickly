-- CreateEnum
CREATE TYPE "Role" AS ENUM ('learner', 'admin');

-- CreateEnum
CREATE TYPE "LevelCode" AS ENUM ('A2', 'B1', 'B1+', 'B2', 'B2+', 'C1');

-- CreateEnum
CREATE TYPE "Accent" AS ENUM ('us', 'uk');

-- CreateEnum
CREATE TYPE "UnitKind" AS ENUM ('standard', 'review');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('draft', 'published');

-- CreateEnum
CREATE TYPE "AudioStatus" AS ENUM ('to_generate', 'generated', 'aligned', 'reviewed');

-- CreateEnum
CREATE TYPE "EntitlementSource" AS ENUM ('code', 'subscription');

-- CreateEnum
CREATE TYPE "FlagScope" AS ENUM ('global', 'level');

-- CreateEnum
CREATE TYPE "WordUseSource" AS ENUM ('oral', 'written', 'self');

-- CreateEnum
CREATE TYPE "RecordingKind" AS ENUM ('answer', 'reading');

-- CreateEnum
CREATE TYPE "PlacementSkill" AS ENUM ('grammar', 'vocabulary', 'listening');

-- CreateEnum
CREATE TYPE "UnitStep" AS ENUM ('listen', 'shadow', 'read', 'vocabulary', 'speak');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified_at" TIMESTAMP(3),
    "name" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'fr',
    "preferred_accent" "Accent",
    "placement_level" "LevelCode",
    "target_level" "LevelCode",
    "daily_goal_min" INTEGER NOT NULL DEFAULT 15,
    "role" "Role" NOT NULL DEFAULT 'learner',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_codes" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "device" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "levels" (
    "id" TEXT NOT NULL,
    "code" "LevelCode" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL,

    CONSTRAINT "levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modules" (
    "id" TEXT NOT NULL,
    "level_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title_fr" TEXT NOT NULL,

    CONSTRAINT "modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "units" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "module_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "kind" "UnitKind" NOT NULL,
    "title" TEXT NOT NULL,
    "theme_fr" TEXT NOT NULL,
    "passage_title" TEXT NOT NULL,
    "passage_text" TEXT NOT NULL,
    "word_count" INTEGER NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'draft',
    "is_free" BOOLEAN NOT NULL DEFAULT false,
    "review_data" JSONB,
    "content_version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_audios" (
    "id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "accent" "Accent" NOT NULL,
    "voice" TEXT NOT NULL,
    "status" "AudioStatus" NOT NULL DEFAULT 'to_generate',
    "storage_key" TEXT,
    "duration_ms" INTEGER,

    CONSTRAINT "unit_audios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "segments" (
    "id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "segments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "segment_timings" (
    "segment_id" TEXT NOT NULL,
    "unit_audio_id" TEXT NOT NULL,
    "start_ms" INTEGER NOT NULL,
    "end_ms" INTEGER NOT NULL,

    CONSTRAINT "segment_timings_pkey" PRIMARY KEY ("segment_id","unit_audio_id")
);

-- CreateTable
CREATE TABLE "word_timings" (
    "unit_audio_id" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "word" TEXT NOT NULL,
    "start_ms" INTEGER NOT NULL,
    "end_ms" INTEGER NOT NULL,

    CONSTRAINT "word_timings_pkey" PRIMARY KEY ("unit_audio_id","index")
);

-- CreateTable
CREATE TABLE "grammar" (
    "unit_id" TEXT NOT NULL,
    "title_fr" TEXT NOT NULL,
    "explanation_fr" TEXT NOT NULL,
    "examples_en" TEXT[],
    "tip_fr" TEXT,

    CONSTRAINT "grammar_pkey" PRIMARY KEY ("unit_id")
);

-- CreateTable
CREATE TABLE "vocabulary_items" (
    "id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "word" TEXT NOT NULL,
    "form_in_text" TEXT NOT NULL,
    "variant_us" TEXT,
    "variant_uk" TEXT,
    "part_of_speech" TEXT NOT NULL,
    "definition_en" TEXT NOT NULL,
    "translation_fr" TEXT NOT NULL,
    "example_en" TEXT NOT NULL,
    "audio_key_us" TEXT,
    "audio_key_uk" TEXT,

    CONSTRAINT "vocabulary_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "speaking_prompts" (
    "id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "speaking_prompts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level_codes" "LevelCode"[],
    "duration_days" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entitlements" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "offer_id" TEXT NOT NULL,
    "source" "EntitlementSource" NOT NULL,
    "granted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3),

    CONSTRAINT "entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activation_codes" (
    "code" TEXT NOT NULL,
    "offer_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "redeemed_by" TEXT,
    "redeemed_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activation_codes_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "feature_flags" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "scope" "FlagScope" NOT NULL DEFAULT 'global',
    "scope_id" TEXT NOT NULL DEFAULT '',
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_progress" (
    "user_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "listen_count" INTEGER NOT NULL DEFAULT 0,
    "accent_override" "Accent",
    "text_unlocked" BOOLEAN NOT NULL DEFAULT false,
    "steps_done" "UnitStep"[],
    "completed_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unit_progress_pkey" PRIMARY KEY ("user_id","unit_id")
);

-- CreateTable
CREATE TABLE "word_uses" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "vocabulary_item_id" TEXT NOT NULL,
    "source" "WordUseSource" NOT NULL,
    "recording_id" TEXT,
    "sentence" TEXT,
    "accepted" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "word_uses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "word_marks" (
    "user_id" TEXT NOT NULL,
    "vocabulary_item_id" TEXT NOT NULL,
    "marks" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "word_marks_pkey" PRIMARY KEY ("user_id","vocabulary_item_id")
);

-- CreateTable
CREATE TABLE "recordings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "prompt_id" TEXT,
    "kind" "RecordingKind" NOT NULL,
    "accent" "Accent" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "duration_ms" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recordings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_activity" (
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "minutes" INTEGER NOT NULL DEFAULT 0,
    "steps_done" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "daily_activity_pkey" PRIMARY KEY ("user_id","date")
);

-- CreateTable
CREATE TABLE "placement_questions" (
    "id" TEXT NOT NULL,
    "skill" "PlacementSkill" NOT NULL,
    "level" "LevelCode" NOT NULL,
    "prompt" TEXT NOT NULL,
    "transcript" TEXT,
    "audio_key_us" TEXT,
    "audio_key_uk" TEXT,
    "choices" TEXT[],
    "answer" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "placement_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "placement_results" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "level" "LevelCode" NOT NULL,
    "score" INTEGER NOT NULL,
    "details" JSONB,
    "taken_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "placement_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "login_codes_email_created_at_idx" ON "login_codes"("email", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "levels_code_key" ON "levels"("code");

-- CreateIndex
CREATE UNIQUE INDEX "levels_order_key" ON "levels"("order");

-- CreateIndex
CREATE UNIQUE INDEX "modules_level_id_number_key" ON "modules"("level_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "units_slug_key" ON "units"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "units_module_id_number_key" ON "units"("module_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "unit_audios_unit_id_accent_key" ON "unit_audios"("unit_id", "accent");

-- CreateIndex
CREATE UNIQUE INDEX "segments_unit_id_order_key" ON "segments"("unit_id", "order");

-- CreateIndex
CREATE UNIQUE INDEX "vocabulary_items_unit_id_order_key" ON "vocabulary_items"("unit_id", "order");

-- CreateIndex
CREATE UNIQUE INDEX "speaking_prompts_unit_id_order_key" ON "speaking_prompts"("unit_id", "order");

-- CreateIndex
CREATE INDEX "entitlements_user_id_idx" ON "entitlements"("user_id");

-- CreateIndex
CREATE INDEX "activation_codes_batch_id_idx" ON "activation_codes"("batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "feature_flags_key_scope_scope_id_key" ON "feature_flags"("key", "scope", "scope_id");

-- CreateIndex
CREATE INDEX "word_uses_user_id_vocabulary_item_id_idx" ON "word_uses"("user_id", "vocabulary_item_id");

-- CreateIndex
CREATE INDEX "recordings_user_id_unit_id_idx" ON "recordings"("user_id", "unit_id");

-- CreateIndex
CREATE INDEX "placement_questions_level_skill_idx" ON "placement_questions"("level", "skill");

-- CreateIndex
CREATE INDEX "placement_results_user_id_idx" ON "placement_results"("user_id");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modules" ADD CONSTRAINT "modules_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "units" ADD CONSTRAINT "units_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_audios" ADD CONSTRAINT "unit_audios_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "segments" ADD CONSTRAINT "segments_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "segment_timings" ADD CONSTRAINT "segment_timings_segment_id_fkey" FOREIGN KEY ("segment_id") REFERENCES "segments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "segment_timings" ADD CONSTRAINT "segment_timings_unit_audio_id_fkey" FOREIGN KEY ("unit_audio_id") REFERENCES "unit_audios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_timings" ADD CONSTRAINT "word_timings_unit_audio_id_fkey" FOREIGN KEY ("unit_audio_id") REFERENCES "unit_audios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grammar" ADD CONSTRAINT "grammar_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vocabulary_items" ADD CONSTRAINT "vocabulary_items_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "speaking_prompts" ADD CONSTRAINT "speaking_prompts_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activation_codes" ADD CONSTRAINT "activation_codes_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activation_codes" ADD CONSTRAINT "activation_codes_redeemed_by_fkey" FOREIGN KEY ("redeemed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_progress" ADD CONSTRAINT "unit_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_progress" ADD CONSTRAINT "unit_progress_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_uses" ADD CONSTRAINT "word_uses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_uses" ADD CONSTRAINT "word_uses_vocabulary_item_id_fkey" FOREIGN KEY ("vocabulary_item_id") REFERENCES "vocabulary_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_uses" ADD CONSTRAINT "word_uses_recording_id_fkey" FOREIGN KEY ("recording_id") REFERENCES "recordings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_marks" ADD CONSTRAINT "word_marks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_marks" ADD CONSTRAINT "word_marks_vocabulary_item_id_fkey" FOREIGN KEY ("vocabulary_item_id") REFERENCES "vocabulary_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_prompt_id_fkey" FOREIGN KEY ("prompt_id") REFERENCES "speaking_prompts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_activity" ADD CONSTRAINT "daily_activity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_results" ADD CONSTRAINT "placement_results_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

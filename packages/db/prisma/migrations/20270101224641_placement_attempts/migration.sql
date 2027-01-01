-- CreateTable
CREATE TABLE "placement_attempts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "current_question_id" TEXT,
    "answers" JSONB NOT NULL DEFAULT '[]',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),
    "abandoned_at" TIMESTAMP(3),

    CONSTRAINT "placement_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "placement_attempts_user_id_started_at_idx" ON "placement_attempts"("user_id", "started_at");

-- AddForeignKey
ALTER TABLE "placement_attempts" ADD CONSTRAINT "placement_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

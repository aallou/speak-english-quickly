-- AlterTable
ALTER TABLE "daily_activity" ADD COLUMN     "last_ping_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "time_zone" TEXT NOT NULL DEFAULT 'Europe/Paris';

-- AlterEnum
ALTER TYPE "EntitlementSource" ADD VALUE 'manual';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "blocked_at" TIMESTAMP(3);

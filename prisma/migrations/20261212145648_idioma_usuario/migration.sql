-- CreateEnum
CREATE TYPE "Locale" AS ENUM ('es', 'en', 'zh');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "locale" "Locale" NOT NULL DEFAULT 'es';

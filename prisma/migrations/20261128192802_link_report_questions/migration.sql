-- AlterTable
ALTER TABLE "link_reports" ADD COLUMN     "questions" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "activity_logs" ADD COLUMN     "details" JSONB,
ADD COLUMN     "ip" TEXT;

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "passportHash" TEXT;

-- CreateIndex
CREATE INDEX "activity_logs_agencyId_createdAt_idx" ON "activity_logs"("agencyId", "createdAt");

-- CreateIndex
CREATE INDEX "customers_passportHash_idx" ON "customers"("passportHash");

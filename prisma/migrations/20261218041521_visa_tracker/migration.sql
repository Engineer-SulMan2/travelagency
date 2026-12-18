-- CreateEnum
CREATE TYPE "VisaStage" AS ENUM ('SUBMITTED', 'DOCUMENTS_RECEIVED', 'PROCESSING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "visa_stage_logs" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "stage" "VisaStage" NOT NULL,
    "note" TEXT,
    "changedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visa_stage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "visa_stage_logs_bookingId_createdAt_idx" ON "visa_stage_logs"("bookingId", "createdAt");

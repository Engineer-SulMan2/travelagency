-- CreateEnum
CREATE TYPE "RefundMode" AS ENUM ('PERCENT', 'FIXED');

-- CreateTable
CREATE TABLE "refunds" (
    "id" TEXT NOT NULL,
    "productType" "ProductType" NOT NULL,
    "bookingId" TEXT NOT NULL,
    "bookingRef" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agencyId" TEXT,
    "mode" "RefundMode" NOT NULL,
    "percent" DECIMAL(5,2),
    "netCost" DECIMAL(12,2) NOT NULL,
    "refundAmount" DECIMAL(12,2) NOT NULL,
    "retainedAmount" DECIMAL(12,2) NOT NULL,
    "commissionReversed" DECIMAL(12,2) NOT NULL,
    "reason" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "refunds_productType_bookingId_idx" ON "refunds"("productType", "bookingId");

-- CreateIndex
CREATE INDEX "refunds_agencyId_idx" ON "refunds"("agencyId");

-- CreateIndex
CREATE INDEX "refunds_userId_idx" ON "refunds"("userId");

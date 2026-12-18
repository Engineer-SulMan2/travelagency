-- CreateEnum
CREATE TYPE "ChangeKind" AS ENUM ('AMEND', 'CANCEL');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "change_requests" (
    "id" TEXT NOT NULL,
    "productType" "ProductType" NOT NULL,
    "bookingId" TEXT NOT NULL,
    "bookingRef" TEXT NOT NULL,
    "kind" "ChangeKind" NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "requesterId" TEXT NOT NULL,
    "agencyId" TEXT,
    "newDate" TEXT,
    "newCheckIn" TEXT,
    "newCheckOut" TEXT,
    "reason" TEXT,
    "penaltyAmount" DECIMAL(12,2),
    "refundPercent" DECIMAL(5,2),
    "adminNote" TEXT,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "change_requests_agencyId_status_idx" ON "change_requests"("agencyId", "status");

-- CreateIndex
CREATE INDEX "change_requests_requesterId_idx" ON "change_requests"("requesterId");

-- CreateIndex
CREATE INDEX "change_requests_productType_bookingId_idx" ON "change_requests"("productType", "bookingId");

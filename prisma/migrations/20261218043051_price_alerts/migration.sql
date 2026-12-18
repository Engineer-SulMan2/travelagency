-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'PRICE_ALERT';

-- CreateTable
CREATE TABLE "price_alerts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agencyId" TEXT,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "departDate" TEXT NOT NULL,
    "targetPrice" DECIMAL(12,2) NOT NULL,
    "lastPrice" DECIMAL(12,2),
    "lastCheckedAt" TIMESTAMP(3),
    "notifiedPrice" DECIMAL(12,2),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_alerts_userId_idx" ON "price_alerts"("userId");

-- CreateIndex
CREATE INDEX "price_alerts_active_lastCheckedAt_idx" ON "price_alerts"("active", "lastCheckedAt");

-- AlterTable (safe to run more than once)
ALTER TABLE "bookings"
  ADD COLUMN IF NOT EXISTS "pnr" TEXT,
  ADD COLUMN IF NOT EXISTS "ticketNumbers" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "supplierName" TEXT,
  ADD COLUMN IF NOT EXISTS "supplierOrderId" TEXT,
  ADD COLUMN IF NOT EXISTS "ticketedAt" TIMESTAMP(3);

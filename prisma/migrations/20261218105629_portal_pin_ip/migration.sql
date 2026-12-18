-- AlterTable
ALTER TABLE "agencies" ADD COLUMN     "adminIpAllowlist" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "login_events" ADD COLUMN     "ip" TEXT;

-- AlterTable
ALTER TABLE "portal_links" ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "pinHash" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "restrictedAdmin" BOOLEAN NOT NULL DEFAULT false;

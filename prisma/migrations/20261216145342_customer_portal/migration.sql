-- CreateTable
CREATE TABLE "portal_links" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "productType" "ProductType" NOT NULL,
    "bookingId" TEXT NOT NULL,
    "bookingOwnerId" TEXT NOT NULL,
    "agencyId" TEXT,
    "createdById" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portal_documents" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileData" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "portal_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "portal_links_token_key" ON "portal_links"("token");

-- CreateIndex
CREATE INDEX "portal_links_agencyId_idx" ON "portal_links"("agencyId");

-- CreateIndex
CREATE UNIQUE INDEX "portal_links_productType_bookingId_key" ON "portal_links"("productType", "bookingId");

-- CreateIndex
CREATE INDEX "portal_documents_linkId_idx" ON "portal_documents"("linkId");

-- AddForeignKey
ALTER TABLE "portal_documents" ADD CONSTRAINT "portal_documents_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "portal_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "SeoAuditSnapshot" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "averageScore" INTEGER NOT NULL,
    "products" INTEGER NOT NULL,
    "healthy" INTEGER NOT NULL,
    "needsWork" INTEGER NOT NULL,
    "critical" INTEGER NOT NULL,
    CONSTRAINT "SeoAuditSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SeoAuditSnapshot_shop_createdAt_idx" ON "SeoAuditSnapshot"("shop", "createdAt");

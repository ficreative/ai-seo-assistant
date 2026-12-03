-- Baseline migration for the existing production schema.
CREATE SCHEMA IF NOT EXISTS "public";

CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" TIMESTAMP(3),
    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SeoJob" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'queued',
    "total" INTEGER NOT NULL DEFAULT 0,
    "okCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "jobType" TEXT NOT NULL DEFAULT 'PRODUCT_SEO',
    "metaTitle" BOOLEAN NOT NULL DEFAULT true,
    "metaDescription" BOOLEAN NOT NULL DEFAULT true,
    "language" TEXT NOT NULL DEFAULT 'tr',
    "settingsJson" TEXT,
    "lastError" TEXT,
    "phase" TEXT NOT NULL DEFAULT 'generating',
    "publishOkCount" INTEGER NOT NULL DEFAULT 0,
    "publishFailedCount" INTEGER NOT NULL DEFAULT 0,
    "publishStartedAt" TIMESTAMP(3),
    "publishFinishedAt" TIMESTAMP(3),
    "lockOwner" TEXT,
    "lockExpiresAt" TIMESTAMP(3),
    "usageReserved" BOOLEAN NOT NULL DEFAULT false,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "totalAttempts" INTEGER NOT NULL DEFAULT 0,
    "totalRetryWaitMs" INTEGER NOT NULL DEFAULT 0,
    "lastHeartbeatAt" TIMESTAMP(3),
    CONSTRAINT "SeoJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SeoJobItem" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL DEFAULT 'PRODUCT',
    "targetId" TEXT,
    "productId" TEXT,
    "productTitle" TEXT,
    "mediaId" TEXT,
    "imageUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "error" TEXT,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "publishStatus" TEXT NOT NULL DEFAULT 'queued',
    "publishError" TEXT,
    "publishedAt" TIMESTAMP(3),
    "genAttempts" INTEGER NOT NULL DEFAULT 0,
    "genRetryWaitMs" INTEGER NOT NULL DEFAULT 0,
    "publishAttempts" INTEGER NOT NULL DEFAULT 0,
    "publishRetryWaitMs" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SeoJobItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BillingSubscription" (
    "shop" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    CONSTRAINT "BillingSubscription_pkey" PRIMARY KEY ("shop")
);

CREATE TABLE "FreePlanUsageMonthly" (
    "shop" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FreePlanUsageMonthly_pkey" PRIMARY KEY ("shop", "month")
);

CREATE INDEX "SeoJobItem_jobId_idx" ON "SeoJobItem"("jobId");
CREATE UNIQUE INDEX "SeoJobItem_jobId_targetType_targetId_key"
    ON "SeoJobItem"("jobId", "targetType", "targetId");

ALTER TABLE "SeoJobItem"
    ADD CONSTRAINT "SeoJobItem_jobId_fkey"
    FOREIGN KEY ("jobId") REFERENCES "SeoJob"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

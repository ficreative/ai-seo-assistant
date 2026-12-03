-- CreateTable
CREATE TABLE "AutomationSetting" (
    "shop" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'off',
    "includeAlt" BOOLEAN NOT NULL DEFAULT true,
    "lastSweepAt" TIMESTAMP(3),
    "lastRunAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationSetting_pkey" PRIMARY KEY ("shop")
);

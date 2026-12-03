// app/billing.plans.js
// Client-safe plan metadata (NO server-only imports here).

export const BILLING_PLANS = {
  FREE: {
    key: "FREE",
    title: "Free Plan",
    subtitle: "For trying the app",
    // Shared monthly credits: one product SEO generation or one image ALT text = 1 credit.
    monthlyProductLimit: 10,
    features: [
      "10 AI generations / month (products or images)",
      "Product meta title & description",
      "Image ALT text with AI image analysis",
      "Generation history",
      "Basic support",
    ],
  },
  PRO: {
    key: "PRO",
    title: "Pro Plan",
    subtitle: "Unlimited + advanced tools",
    features: [
      "Unlimited product and image generations",
      "Blog article SEO generation",
      "Bulk generate + bulk apply/publish",
      "Advanced filters & interactive tables",
      "Priority queue processing",
      "Retry failed items",
      "Detailed error insights",
      "Debug report export",
      "Priority support",
    ],
    // Display-only (mock billing). Real billing can override later.
    priceMonthlyText: "$19.90 / month",
    priceAnnualText: "$200 / year",
  },
};

export const DEFAULT_BILLING_MODE = "mock"; // "mock" | "shopify"

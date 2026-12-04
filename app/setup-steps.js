// Setup checklist shown on the dashboard until every step is done (replaces the old Get started page).
export function computeSetupSteps({ settings = {}, productJobs = 0, imageJobs = 0, publishedJobs = 0, automationMode = "off", isPro = false } = {}) {
  const steps = [
    {
      key: "settings",
      title: "Set your brand and language",
      description: "Add your brand name and AI output language so suggestions match your store.",
      done: Boolean(String(settings?.brandName || "").trim() && settings?.language),
      href: "/app/settings",
      cta: "Open settings",
    },
    {
      key: "product",
      title: "Generate SEO for your first products",
      description: "Start with 5–10 products and look at the suggestions.",
      done: Number(productJobs) > 0,
      href: "/app/seo-tools",
      cta: "Open SEO Tools",
    },
    {
      key: "publish",
      title: "Review and publish",
      description: "Approve the suggestions you like; every publish can be undone.",
      done: Number(publishedJobs) > 0,
      href: "/app/generation-history",
      cta: "Open Generation History",
    },
    {
      key: "images",
      title: "Add ALT text to product images",
      description: "AI looks at each photo and writes descriptive ALT text.",
      done: Number(imageJobs) > 0,
      href: "/app/seo-tools?tab=images",
      cta: "Generate ALT text",
    },
    {
      key: "automation",
      title: "Turn on automatic mode",
      description: isPro ? "New products get missing meta tags and ALT text automatically." : "Available on Pro: new products are optimized automatically.",
      done: automationMode !== "off",
      href: isPro ? "/app/settings" : "/app/billing",
      cta: isPro ? "Turn on" : "See Pro",
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done) || null;
  return { steps, doneCount, total: steps.length, complete: doneCount === steps.length, nextKey: next?.key || null };
}

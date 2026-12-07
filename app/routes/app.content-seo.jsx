// Collections & pages SEO generation (action only). The list UI is the Collections / Pages tabs
// of SEO Tools (components/content-seo-panel.jsx), which posts here to start a job.
import { redirect } from "react-router";
import { authenticate } from "../shopify.server";
import { getBillingContext, reserveIfFreePlan } from "../billing.gating.server.js";
import { createContentSeoJob } from "../jobs.server.js";
import { enqueueSeoJob } from "../queue.server.js";
import { adminLocaleFromRequest, resolveOutputLanguage } from "../output-language.js";

const MAX_ITEMS = 250;

async function getSettings(admin) {
  const response = await admin.graphql(`#graphql
    query ContentSeoSettings { shop { metafield(namespace: "ai_seo_assistant", key: "settings") { value } } }`);
  const json = await response.json();
  try { return JSON.parse(json?.data?.shop?.metafield?.value || "{}"); } catch { return {}; }
}

// The screen now lives in SEO Tools (Collections / Pages tabs); old links land there.
export const loader = async ({ request }) => {
  await authenticate.admin(request);
  const url = new URL(request.url);
  const params = new URLSearchParams(url.search);
  params.set("tab", params.get("tab") === "pages" ? "pages" : "collections");
  return redirect(`/app/seo-tools?${params.toString()}`);
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  if (String(form.get("intent")) !== "generate") return { ok: false, error: "Unknown intent" };

  const kind = String(form.get("kind")) === "pages" ? "PAGE" : "COLLECTION";
  let targets = [];
  try { targets = JSON.parse(String(form.get("targets") || "[]")); } catch { targets = []; }
  const prefix = kind === "PAGE" ? "gid://shopify/Page/" : "gid://shopify/Collection/";
  targets = (Array.isArray(targets) ? targets : [])
    .filter((t) => String(t?.id || "").startsWith(prefix))
    .slice(0, MAX_ITEMS)
    .map((t) => ({ id: String(t.id), title: String(t.title || "").slice(0, 255) }));
  if (!targets.length) return { ok: false, error: "Select at least one item." };

  const fields = { metaTitle: String(form.get("metaTitle")) !== "false", metaDescription: String(form.get("metaDescription")) !== "false" };
  if (!fields.metaTitle && !fields.metaDescription) return { ok: false, error: "Choose at least one field." };

  const billing = await getBillingContext({ shop: session.shop, admin });
  if (!billing.isPro) {
    const reservation = await reserveIfFreePlan({ shop: session.shop, productCount: targets.length, admin });
    if (!reservation.ok) {
      return { ok: false, code: reservation.code, error: `Your Free plan has ${reservation.free?.remaining ?? 0} generation(s) left this month.` };
    }
  }

  const settings = await getSettings(admin);
  const language = resolveOutputLanguage({ settings, adminLocale: adminLocaleFromRequest(request) });
  const job = await createContentSeoJob({
    shop: session.shop,
    kind,
    targets,
    seed: { language, settings: { ...settings, source: "content_seo" }, fields },
    usageReserved: !billing.isPro,
  });
  await enqueueSeoJob(job.id, "generate");
  return { ok: true, jobId: job.id };
};

export default function ContentSeoRedirect() {
  return null;
}

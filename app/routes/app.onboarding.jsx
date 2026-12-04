import { useUiText } from "../ui-text.js";
import { useLoaderData, useLocation, useRouteError, isRouteErrorResponse } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import {
  Page,
  Card,
  Text,
  BlockStack,
  InlineGrid,
  InlineStack,
  Box,
  Button,
  List,
  Banner,
  Badge,
  ProgressBar,
  Divider,
} from "@shopify/polaris";

import prisma from "../db.server.js";
import { authenticate } from "../shopify.server";
import { getBillingContext } from "../billing.gating.server.js";
import { createTranslator, localeFromSearch } from "../i18n.js";
import { auditCatalog } from "../seo-audit.js";
import { resolveOutputLanguage } from "../output-language.js";
import { ErrorState } from "../components/route-feedback.jsx";

const SETTINGS_NAMESPACE = "ai_seo_assistant";
const SETTINGS_KEY = "settings";

async function getSettingsFromMetafield(admin) {
  const query = `#graphql
    query GetAiSeoAssistantSettings($namespace: String!, $key: String!) {
      shop {
        id
        metafield(namespace: $namespace, key: $key) {
          id
          type
          value
        }
      }
    }`;

  const res = await admin.graphql(query, {
    variables: { namespace: SETTINGS_NAMESPACE, key: SETTINGS_KEY },
  });

  const json = await res.json();
  const raw = json?.data?.shop?.metafield?.value;

  let settings = null;

  if (raw) {
    try {
      settings = JSON.parse(raw);
    } catch {
      settings = null;
    }
  }

  return settings || {};
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  let settings = {};
  let billingCtx = { planKey: "free", isPro: false, mode: "live", free: { used: 0, remaining: 10, limit: 10 } };
  try {
    settings = await getSettingsFromMetafield(admin);
  } catch (error) {
    console.warn("Onboarding settings could not be loaded:", error);
  }
  try {
    billingCtx = await getBillingContext({ shop: session.shop, admin });
  } catch (error) {
    console.warn("Onboarding billing context could not be loaded:", error);
  }

  const billing = {
    planKey: billingCtx.planKey,
    isPro: billingCtx.isPro,
    mode: billingCtx.mode,
    free: billingCtx.free,
  };

  const [totalJobs, productJobs, imageJobs, blogJobs, productResponse] = await Promise.all([
    prisma.seoJob.count({
      where: { shop: session.shop },
    }),
    prisma.seoJob.count({
      where: { shop: session.shop, jobType: "PRODUCT_SEO" },
    }),
    prisma.seoJob.count({
      where: { shop: session.shop, jobType: "ALT_TEXT_IMAGES" },
    }),
    prisma.seoJob.count({
      where: { shop: session.shop, jobType: "BLOG_SEO_META" },
    }),
    admin.graphql(`#graphql
      query OnboardingCatalogHealth {
        products(first: 100, sortKey: UPDATED_AT, reverse: true) {
          nodes {
            id title seo { title description }
            media(first: 20) { nodes { ... on MediaImage { image { altText } } } }
          }
        }
      }
    `),
  ]);
  const productJson = await productResponse.json();
  const catalog = auditCatalog(productJson?.data?.products?.nodes || []);

  return jsonResponse({
    shop: session.shop,
    settings,
    billing,
    stats: {
      totalJobs,
      productJobs,
      imageJobs,
      blogJobs,
      catalog: catalog.summary,
      missingAltImages: catalog.rows.reduce((sum, row) => sum + Number(row.missingAlt || 0), 0),
    },
  });
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

const languageLabels = {
  tr: "Turkish",
  en: "English",
  de: "German",
  fr: "French",
  es: "Spanish",
  it: "Italian",
  nl: "Dutch",
  pt: "Portuguese",
};

function DashboardCard({ children }) {
  return <Card>{children}</Card>;
}

export default function Onboarding() {
  const L = useUiText();
  const { settings, billing, stats } = useLoaderData();
  const location = useLocation();
  const t = createTranslator(localeFromSearch(location.search));
  const isTurkish = localeFromSearch(location.search) === "tr";

  const withSearch = (path) => {
    const search = location.search || "";
    if (!search) return path;

    return path.includes("?")
      ? `${path}&${search.replace(/^\?/, "")}`
      : `${path}${search}`;
  };

  const missingSettings = [
    !settings?.brandName ? L("Brand name") : null,
    !settings?.targetKeyword ? L("Target keyword") : null,
    !settings?.language ? L("Output language") : null,
  ].filter(Boolean);
  const isConfigured = missingSettings.length === 0;
  const outputLanguage = resolveOutputLanguage({ settings, adminLocale: new URLSearchParams(location.search).get("locale") });

  const stepSettings = Boolean(isConfigured);
  const stepProduct = (stats?.productJobs || 0) > 0;
  const stepReview = (stats?.totalJobs || 0) > 0;
  const stepImages = (stats?.imageJobs || 0) > 0;
  const stepBlog = (stats?.blogJobs || 0) > 0;
  const catalogNeedsAttention = Number(stats?.catalog?.needsWork || 0) + Number(stats?.catalog?.critical || 0);
  const missingAltImages = Number(stats?.missingAltImages || 0);

  const steps = [
    {
      key: "settings",
      label: isTurkish ? "Ayarları tamamla" : "Complete settings",
      description: isTurkish ? "Marka, hedef kelime ve çıktı dilini belirleyin." : "Set your brand, target keyword, and output language.",
      estimate: "1 min",
      done: stepSettings,
      href: "/app/settings",
    },
    {
      key: "product",
      label: isTurkish ? "Ürünler için SEO üret" : "Generate SEO for products",
      description: isTurkish ? "Önce 5–10 ürünle güvenli bir deneme yapın." : "Start safely with 5–10 products.",
      estimate: "2 min",
      done: stepProduct,
      href: "/app/seo-tools?tab=products",
    },
    {
      key: "review",
      label: isTurkish ? "Sonuçları incele" : "Review results in Generation History",
      description: isTurkish ? "AI önerilerini yayınlamadan önce kontrol edin." : "Review AI suggestions before publishing.",
      estimate: "2 min",
      done: stepReview,
      href: "/app/generation-history",
    },
    {
      key: "images",
      label: isTurkish ? "Görseller için ALT üret" : "Generate ALT text for images",
      description: isTurkish ? "Eksik ALT metinlerini erişilebilir hale getirin." : "Improve accessibility for missing ALT text.",
      estimate: "2 min",
      done: stepImages,
      href: "/app/seo-tools?tab=images",
      proOnly: false,
    },
    {
      key: "blog",
      label: isTurkish ? "Blog yazıları için SEO üret" : "Generate SEO for blog articles",
      description: isTurkish ? "Blog içeriklerinin arama görünürlüğünü artırın." : "Improve search visibility for blog content.",
      estimate: "2 min",
      done: stepBlog,
      href: "/app/seo-tools?tab=articles",
      proOnly: true,
    },
  ];

  const planKey = String(billing?.planKey || "").toLowerCase();

  const isProPlan =
    Boolean(billing?.isPro) ||
    planKey.includes("pro") ||
    planKey.includes("monthly") ||
    planKey.includes("yearly") ||
    planKey.includes("annual");

  const availableSteps = steps.filter((s) => !s.proOnly || isProPlan);
  const doneCount = availableSteps.filter((s) => s.done).length;
  const progress = clamp(Math.round((doneCount / availableSteps.length) * 100), 0, 100);
  const recommendedKey = !isConfigured
    ? "settings"
    : !stepProduct && catalogNeedsAttention
      ? "product"
      : !stepProduct
        ? "product"
        : !stepReview
          ? "review"
          : !stepImages && missingAltImages > 0
            ? "images"
            : !stepBlog && isProPlan
              ? "blog"
              : null;
  const nextStep = (recommendedKey ? steps.find((s) => s.key === recommendedKey && !s.done && (!s.proOnly || isProPlan)) : null)
    || steps.find((s) => !s.done && (!s.proOnly || isProPlan))
    || null;

  const freeUsed = billing?.free?.used || 0;
  const freeLimit = billing?.free?.limit || billing?.free?.monthlyLimit || 0;
  const freeRemaining =
    typeof billing?.free?.remaining === "number"
      ? billing.free.remaining
      : Math.max(0, freeLimit - freeUsed);
  const catalogProducts = Number(stats?.catalog?.products || 0);
  const usagePercent = freeLimit ? Math.round((freeUsed / Math.max(1, freeLimit)) * 100) : 0;
  const setupComplete = progress === 100;

  return (
    <Page title={t("getStarted")} fullWidth>
      <InlineGrid columns={{ xs: 1, md: 2 }} gap="400">
          <Box gridColumn={{ xs: "span 1", md: "span 2" }}>
            <Banner
              tone={progress === 100 ? "success" : "info"}
              title={setupComplete ? t("setupComplete") : (isTurkish ? "Mağazanızı 5 dakikada hazırlayın" : "Get your store ready in 5 minutes")}
              action={nextStep ? { content: t("continueSetup"), url: withSearch(nextStep.href) } : { content: isTurkish ? "SEO denetimini aç" : "Open SEO audit", url: withSearch("/app/seo-audit") }}
            >
              <BlockStack gap="200">
                <Text as="p">{nextStep ? `${isTurkish ? "Sıradaki adım" : "Next step"}: ${nextStep.label} · ${nextStep.estimate}` : (isTurkish ? "Tüm temel adımlar tamamlandı. Artık kataloğunuzu ölçekleyebilirsiniz." : "Your core setup is complete. You can now scale across your catalog.")}</Text>
                <Text as="p" variant="bodySm" tone="subdued">{isTurkish ? "İlk denemede yalnızca 5–10 ürün seçerek sonuçları güvenle kontrol edin." : "For your first run, select only 5–10 products so you can review the output safely."}</Text>
                {catalogNeedsAttention > 0 ? <Text as="p" variant="bodySm" tone="warning">{isTurkish ? `${catalogNeedsAttention} üründe SEO sorunu bulundu; ilk önerimiz bu ürünlerle başlamanız.` : `${catalogNeedsAttention} products need SEO attention; we recommend starting there.`}</Text> : null}
                {catalogNeedsAttention === 0 && missingAltImages > 0 ? <Text as="p" variant="bodySm" tone="warning">{isTurkish ? `${missingAltImages} görselde ALT metni eksik.` : `${missingAltImages} images are missing ALT text.`}</Text> : null}
              </BlockStack>
            </Banner>
          </Box>
          <DashboardCard>
            <BlockStack gap="400">
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="100">
                  <Text as="h2" variant="headingMd">
                    {t("setupChecklist")}
                  </Text>
                  <Text as="p" variant="bodySm">
                    {doneCount} / {availableSteps.length} {isTurkish ? "tamamlandı" : "completed"}
                  </Text>
                </BlockStack>

                <Badge tone={progress === 100 ? "success" : "info"}>
                  {progress}%
                </Badge>
              </InlineStack>

              <ProgressBar progress={progress} />

              <InlineStack align="space-between" blockAlign="center">
                <Text as="p" variant="bodySm" tone="subdued">
                  {t("outputLanguage")}: {languageLabels[outputLanguage] || outputLanguage.toUpperCase()}
                </Text>
                <Button size="slim" variant="plain" url={withSearch("/app/settings")}>
                  {isTurkish ? "Ayarları düzenle" : "Edit settings"}
                </Button>
              </InlineStack>

              {missingSettings.length > 0 ? (
                <Banner tone="warning" title={isTurkish ? "Ayarlarınızı tamamlayın" : "Complete your settings"}>
                  <Text as="p" variant="bodySm">
                    {isTurkish ? `${missingSettings.join(", ")} alanlarını doldurarak daha ilgili AI önerileri alın.` : `Add ${missingSettings.join(", ")} to get more relevant AI suggestions.`}
                  </Text>
                </Banner>
              ) : null}

              <Divider />

              <List type="bullet">
                {steps.map((s) => {
                  const locked = Boolean(s.proOnly) && !isProPlan;

                  return (
                    <List.Item key={s.key}>
                      <div>
                        <InlineStack
                          align="space-between"
                          blockAlign="center"
                          gap="300"
                          wrap
                        >
                          <div>
                            <InlineStack gap="200" blockAlign="center" wrap>
                              <Badge
                                tone={
                                  s.done
                                    ? "success"
                                    : locked
                                      ? "critical"
                                      : nextStep?.key === s.key
                                        ? "attention"
                                      : "info"
                                }
                              >
                                {s.done ? (isTurkish ? "Tamamlandı" : "Done") : locked ? L("Pro") : nextStep?.key === s.key ? (isTurkish ? "Sıradaki" : "Next") : (isTurkish ? "Bekliyor" : "Todo")}
                              </Badge>

                              <BlockStack gap="050">
                                <Text as="span" variant="bodyMd">{s.label}</Text>
                                <Text as="span" variant="bodySm" tone="subdued">{s.description} · {s.estimate}</Text>
                              </BlockStack>
                            </InlineStack>
                          </div>

                          <Button
                            size="slim"
                            disabled={locked}
                            url={withSearch(s.href)}
                            variant={s.done ? "secondary" : "primary"}
                          >
                            {s.done ? (isTurkish ? "Aç" : "Open") : locked ? (isTurkish ? "Yükselt" : L("Upgrade")) : (isTurkish ? "Başlat" : "Start")}
                          </Button>
                        </InlineStack>
                      </div>
                    </List.Item>
                  );
                })}
              </List>
            </BlockStack>
          </DashboardCard>

          <DashboardCard>
            <BlockStack gap="400">
              <Text as="h2" variant="headingMd">
                {t("quickActions")}
              </Text>

              <InlineGrid columns={{ xs: 1, sm: 2 }} gap="300">
                <Box padding="300" background="bg-surface-secondary" borderRadius="200"><BlockStack gap="200"><Text as="p" fontWeight="semibold">{isTurkish ? "Ürün SEO'su" : L("Product SEO")}</Text><Text as="p" variant="bodySm" tone="subdued">{catalogProducts} {isTurkish ? "ürün tarandı" : "products scanned"}</Text><Button variant="primary" url={withSearch("/app/seo-tools?tab=products")}>{isTurkish ? "Ürünler için üret" : "Generate for products"}</Button></BlockStack></Box>
                <Box padding="300" background="bg-surface-secondary" borderRadius="200"><BlockStack gap="200"><Text as="p" fontWeight="semibold">{isTurkish ? "Görsel ALT" : L("Image ALT")}</Text><Text as="p" variant="bodySm" tone="subdued">{missingAltImages} {isTurkish ? "eksik görsel" : "images missing ALT"}</Text><Button disabled={missingAltImages === 0} url={withSearch("/app/seo-tools?tab=images")}>{isTurkish ? "ALT üret" : "Generate ALT"}</Button></BlockStack></Box>
                <Box padding="300" background="bg-surface-secondary" borderRadius="200"><BlockStack gap="200"><Text as="p" fontWeight="semibold">{isTurkish ? L("Blog SEO") : L("Blog SEO")}</Text><Text as="p" variant="bodySm" tone="subdued">{stats?.blogJobs || 0} {isTurkish ? "blog üretimi" : "blog jobs"}</Text><Button disabled={!isProPlan} url={withSearch("/app/seo-tools?tab=articles")}>{isTurkish ? "Blog için üret" : "Generate for blog"}</Button></BlockStack></Box>
                <Box padding="300" background="bg-surface-secondary" borderRadius="200"><BlockStack gap="200"><Text as="p" fontWeight="semibold">{isTurkish ? "Üretim geçmişi" : L("Generation history")}</Text><Text as="p" variant="bodySm" tone="subdued">{stats?.totalJobs || 0} {isTurkish ? "iş kaydı" : "jobs recorded"}</Text><Button url={withSearch("/app/generation-history")}>{isTurkish ? "Geçmişi görüntüle" : "View history"}</Button></BlockStack></Box>
              </InlineGrid>

              <Banner tone="info" title={isTurkish ? "Güvenli başlangıç" : "Safe first run"}>
                <BlockStack gap="200">
                  <Text as="p" variant="bodySm">{isTurkish ? "Önerilen sonuçları önce 5–10 ürünle test edin; yayınlamadan önce Generation History ekranında inceleyin." : "Test recommendations on 5–10 products first, then review them in Generation History before publishing."}</Text>
                  <Button size="slim" url={withSearch("/app/seo-tools?tab=products")}>{isTurkish ? "İlk ürünleri seç" : "Select first products"}</Button>
                </BlockStack>
              </Banner>

              {!isProPlan ? (
                <Text as="p" variant="bodySm" tone="subdued">
                  {isTurkish ? "Görsel ALT ve Blog üreticileri Pro özellikleridir." : "Image ALT and Blog generators are Pro features."}
                </Text>
              ) : (
                <Text as="p" variant="bodySm" tone="subdued">
                  {isTurkish ? "Pro planınız aktif. Ürün SEO, Görsel ALT ve Blog SEO üreticileri kullanılabilir." : "Your Pro plan is active. Product SEO, Image ALT, and Blog SEO generators are unlocked."}
                </Text>
              )}
            </BlockStack>
          </DashboardCard>

          <DashboardCard>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">
                {t("planLimits")}
              </Text>

              {!isProPlan ? (
                <Banner
                  tone="info"
                  title={isTurkish ? "Free plan limitleri" : "Free plan limits"}
                  action={{
                    content: isTurkish ? "Pro'ya yükselt" : L("Upgrade to Pro"),
                    url: withSearch("/app/billing"),
                  }}
                >
                  <Text as="p" variant="bodyMd">
                    {isTurkish ? "Ürün SEO üretimi aylık limit ile kullanılabilir. Görsel ALT ve Blog SEO Pro özellikleridir." : "Product SEO generation is available with a monthly limit. Image ALT and Blog SEO are Pro features."}
                  </Text>

                  {freeLimit ? (
                    <BlockStack gap="200">
                      <Text as="p" variant="bodyMd">
                        {isTurkish ? "Aylık ürün kullanımı" : "Monthly product usage"}: <b>{freeUsed}</b> / <b>{freeLimit}</b> · {isTurkish ? "kalan" : "remaining"}: <b>{freeRemaining}</b> · <b>{usagePercent}%</b>
                      </Text>
                      <ProgressBar progress={usagePercent} tone={freeRemaining <= 1 ? "critical" : "highlight"} />
                      <Text as="p" variant="bodySm" tone={freeRemaining <= 1 ? "critical" : "subdued"}>{freeRemaining <= 1 ? (isTurkish ? "Limitiniz dolmak üzere; devam etmek için Pro'ya yükseltin." : "Your limit is nearly reached; upgrade to Pro to continue.") : (isTurkish ? "Kalan haklar ürün SEO üretimlerinde kullanılabilir." : "Remaining credits can be used for product SEO generation.")}</Text>
                    </BlockStack>
                  ) : null}
                </Banner>
              ) : (
                <Banner tone="success" title={isTurkish ? "Pro plan aktif" : "Pro plan active"}>
                  <BlockStack gap="200">
                    <Text as="p" variant="bodyMd">
                      {isTurkish ? "Pro planınız aktif. Tüm AI SEO üreticileri kullanılabilir." : "Your Pro plan is active. All AI SEO generators are unlocked."}
                    </Text>

                    <Text as="p" variant="bodyMd">
                      {isTurkish ? "Ürün başlık/açıklamaları, ürün görselleri için ALT metni ve blog SEO metadata üretebilirsiniz." : "You can generate SEO titles and descriptions for products, ALT text for product images, and SEO metadata for blog articles."}
                    </Text>

                    <Text as="p" variant="bodySm" tone="subdued">
                      {L("Plan:")} <b>{billing?.planKey || L("Pro")}</b>
                    </Text>
                  </BlockStack>
                </Banner>
              )}
            </BlockStack>
          </DashboardCard>

          <DashboardCard>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">
                {t("activity")}
              </Text>

              <Text as="p" variant="bodyMd">
                {isTurkish ? "Ürün işlemleri" : "Product jobs"}: <b>{stats?.productJobs || 0}</b>
              </Text>

              <Text as="p" variant="bodyMd">
                {isTurkish ? "Görsel işlemleri" : "Image jobs"}: <b>{stats?.imageJobs || 0}</b>
              </Text>

              <Text as="p" variant="bodyMd">
                {isTurkish ? "Blog işlemleri" : "Blog jobs"}: <b>{stats?.blogJobs || 0}</b>
              </Text>

              <Text as="p" variant="bodyMd">
                {isTurkish ? "Toplam işlem" : "Total jobs"}: <b>{stats?.totalJobs || 0}</b>
              </Text>

              <Divider />

              <Text as="p" variant="bodySm" tone="subdued">
                {isTurkish ? "İpucu: 5–10 ürünle başlayın, sonuçları inceleyin ve sonra ölçeği artırın." : "Tip: Start with 5–10 products, review the results, then scale up."}
              </Text>
            </BlockStack>
          </DashboardCard>

          <DashboardCard>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">
                {t("bestPractices")}
              </Text>

              <List type="bullet">
                <List.Item>{isTurkish ? "Başlıkları yaklaşık 60 karakterin altında tutun." : "Keep titles under ~60 characters."}</List.Item>
                <List.Item>{isTurkish ? "Tek ve net bir anahtar kelime kullanın; anahtar kelime doldurmaktan kaçının." : "Use one clear keyword, avoid stuffing."}</List.Item>
                <List.Item>{isTurkish ? "Açıklamaları ürün ve hedef kitleyle uyumlu yazın." : "Write descriptions that match the product and audience."}</List.Item>
                <List.Item>{isTurkish ? "ALT metni: gördüğünüzü ve ürün bağlamını açıklayın." : "ALT text: describe what you see + product context."}</List.Item>
              </List>
            </BlockStack>
          </DashboardCard>

          <DashboardCard>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">
                {t("shortcuts")}
              </Text>

              <InlineStack gap="200" wrap>
                <Button url={withSearch("/app/seo-tools")}>{isTurkish ? "SEO araçları" : "SEO Tools"}</Button>
                <Button url={withSearch("/app/generation-history")}>
                  {isTurkish ? "Üretim geçmişi" : L("Generation History")}
                </Button>
                <Button url={withSearch("/app/settings")}>{isTurkish ? "Ayarlar" : L("Settings")}</Button>
                <Button url={withSearch("/app/billing")}>{isTurkish ? "Faturalandırma" : L("Billing")}</Button>
              </InlineStack>

              {!isConfigured ? (
                <Text as="p" variant="bodySm" tone="subdued">
                  {isTurkish ? "En iyi sonuçlar için ayarları tamamlayın." : "Complete Settings to get the best results."}
                </Text>
              ) : null}
            </BlockStack>
          </DashboardCard>
      </InlineGrid>
    </Page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);

export function ErrorBoundary() {
  const L = useUiText();
  const err = useRouteError();
  const message = isRouteErrorResponse(err)
    ? (err.data || err.statusText)
    : err instanceof Error
      ? err.message
      : String(err);
  return (
    <Page fullWidth title={L("Get started")}>
      <ErrorState
        locale="en"
        title={L("Unable to open Get started")}
        message={message}
        retryAction={{ content: L("Try again"), onAction: () => window.location.reload() }}
        helpAction={{ content: L("Open dashboard"), url: "/app" }}
      />
    </Page>
  );
}

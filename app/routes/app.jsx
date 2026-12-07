// app/routes/app.jsx
import { useEffect, useMemo, useState } from "react";
import { Outlet, useLoaderData, useLocation, useNavigate, useNavigation, useRouteError, isRouteErrorResponse } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider as ShopifyAppProvider } from "@shopify/shopify-app-react-router/react";
import { Page, Banner, Text, BlockStack, Box, Button, InlineStack } from "@shopify/polaris";

import { authenticate } from "../shopify.server";
import { createTranslator } from "../i18n.js";
import { ErrorState } from "../components/route-feedback.jsx";
import { PageSkeleton } from "../components/page-skeleton.jsx";

export const loader = async ({ request }) => {
  const { getBillingContext } = await import("../billing.gating.server.js");
  const { session, admin } = await authenticate.admin(request);

  const url = new URL(request.url);
  const host = url.searchParams.get("host") || "";
  const embedded = url.searchParams.get("embedded") || "";
  const locale = url.searchParams.get("locale") || "en";

  const [billing] = await Promise.all([
    getBillingContext({ shop: session.shop, admin }),
  ]);

  return {
    apiKey: process.env.SHOPIFY_API_KEY || "",
    shop: session.shop || "",
    host,
    embedded,
    locale,
    billing: {
      isPro: billing.isPro,
      planKey: billing.planKey,
      free: billing.free,
    },
  };
};

// (Aşağısı senin mevcut componentlerin aynı kalabilir)
export default function App() {
  const { apiKey, shop, host, embedded, locale, billing } = useLoaderData();
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  const t = createTranslator(locale);
  const [planBannerDismissed, setPlanBannerDismissed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Links like url="/app/support" drop Shopify's ?locale=, and every loader would fall back to English.
  // Put the remembered admin language back on the URL so pages keep the merchant's language.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(location.search);
    if (params.get("locale")) return;
    const remembered = window.sessionStorage.getItem("shopifyLocale");
    if (!remembered) return;
    params.set("locale", remembered);
    navigate(`${location.pathname}?${params.toString()}${location.hash || ""}`, { replace: true, preventScrollReset: true });
  }, [location.pathname, location.search, location.hash, navigate]);
  const freeUsagePercent = billing?.free?.limit ? Math.round((billing.free.used / billing.free.limit) * 100) : 0;

  useEffect(() => {
    if (typeof window !== "undefined" && window.sessionStorage.getItem("ai-seo-plan-banner-dismissed") === "1") setPlanBannerDismissed(true);
  }, []);

  const dismissPlanBanner = () => {
    setPlanBannerDismissed(true);
    if (typeof window !== "undefined") window.sessionStorage.setItem("ai-seo-plan-banner-dismissed", "1");
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (shop) window.sessionStorage.setItem("shopifyShop", shop);
    if (host) window.sessionStorage.setItem("shopifyHost", host);
    if (embedded) window.sessionStorage.setItem("shopifyEmbedded", embedded);
    if (locale && new URLSearchParams(window.location.search).get("locale")) window.sessionStorage.setItem("shopifyLocale", locale);
  }, [shop, host, embedded, locale]);

  const navQuery = useMemo(() => {
    const out = new URLSearchParams();
    if (shop) out.set("shop", shop);
    if (host) out.set("host", host);
    if (embedded) out.set("embedded", embedded);
    if (locale) out.set("locale", locale);
    const qs = out.toString();
    return qs ? `?${qs}` : "";
  }, [shop, host, embedded, locale]);
  // While moving to another app page, show a skeleton of the page that is loading.
  const navigation = useNavigation();
  const pagePaths = {
    "/app": isTurkish ? "Ana sayfa" : "Home",
    "/app/seo-tools": t("seoTools"),
    "/app/content-seo": isTurkish ? "Koleksiyon ve sayfalar" : "Collections & pages",
    "/app/seo-audit": t("seoAudit"),
    "/app/generation-history": t("generationHistory"),
    "/app/billing": t("billing"),
    "/app/settings": t("settings"),
    "/app/support": t("support"),
  };
  const pendingPath = navigation.state === "loading" ? navigation.location?.pathname : null;
  const pendingTitle = pendingPath && pendingPath !== location.pathname
    ? (pagePaths[pendingPath] ?? (pendingPath.startsWith("/app/generation-history/") ? t("generationHistory") : ""))
    : null;

  return (
    <ShopifyAppProvider apiKey={apiKey} embedded={true}>
      {/* App Bridge app nav (replaces the deprecated NavMenu / static navigation). */}
      <s-app-nav>
        <s-link href={`/app${navQuery}`} rel="home">{isTurkish ? "Ana sayfa" : "Home"}</s-link>
        <s-link href={`/app/seo-tools${navQuery}`}>{t("seoTools")}</s-link>
        <s-link href={`/app/content-seo${navQuery}`}>{isTurkish ? "Koleksiyon ve sayfalar" : "Collections & pages"}</s-link>
        <s-link href={`/app/seo-audit${navQuery}`}>{t("seoAudit")}</s-link>
        <s-link href={`/app/generation-history${navQuery}`}>{t("generationHistory")}</s-link>
        <s-link href={`/app/billing${navQuery}`}>{t("billing")}</s-link>
        <s-link href={`/app/settings${navQuery}`}>{t("settings")}</s-link>
        <s-link href={`/app/support${navQuery}`}>{t("support")}</s-link>
      </s-app-nav>

      {!billing?.isPro && !planBannerDismissed ? (
        <Box padding="300">
          <Banner dismissible onDismiss={dismissPlanBanner} tone={freeUsagePercent >= 100 ? "critical" : "warning"} title={freeUsagePercent >= 100 ? (isTurkish ? "Ücretsiz plan limiti doldu" : "Free plan limit reached") : (isTurkish ? "Ücretsiz plan limitleri" : "Free plan limits")}>
            <BlockStack gap="200">
              <Text as="p" variant="bodyMd">
                {freeUsagePercent >= 100 ? (isTurkish ? "Bu ay yeni ücretsiz üretim başlatılamıyor. Billing sayfasından Pro plana geçebilirsiniz." : "New Free plan generations are paused this month. Upgrade to Pro from Billing to continue.") : (isTurkish ? "Şu anda Ücretsiz plandasınız. Bazı özellikler sınırlıdır." : "You are currently on the Free plan. Some features are limited.")}
              </Text>
              {billing?.free ? (
                <Text as="p" variant="bodySm" tone="subdued">
                  {isTurkish ? "Aylık kullanım" : "Monthly usage"}: {billing.free.used}/{billing.free.limit} {isTurkish ? "kullanıldı" : "used"} · {billing.free.remaining} {isTurkish ? "kaldı" : "remaining"}
                </Text>
              ) : null}
              <InlineStack gap="200" wrap>
                <Button url={`/app/billing${navQuery}`} variant="primary">{t("upgrade")} Pro</Button>
              </InlineStack>
            </BlockStack>
          </Banner>
        </Box>
      ) : null}

      <a href="#main-content" onFocus={(event) => { event.currentTarget.style.top = "8px"; }} onBlur={(event) => { event.currentTarget.style.top = "-40px"; }} style={{ position: "absolute", top: "-40px", left: "8px", zIndex: 1000, padding: "8px 12px", background: "white", color: "#202223", borderRadius: "4px" }}>{t("skipToContent")}</a>
      <main id="main-content" tabIndex="-1">{pendingTitle !== null ? <PageSkeleton key={navigation.location?.pathname} title={pendingTitle} /> : <Outlet />}</main>
    </ShopifyAppProvider>
  );
}

export function ErrorBoundary() {
  const err = useRouteError();
  console.error("Route ErrorBoundary:", err);

  if (
    isRouteErrorResponse(err) &&
    err.status === 200 &&
    typeof err.data === "string" &&
    err.data.includes("cdn.shopify.com/shopifycloud/app-bridge.js")
  ) {
    return boundary.error(err);
  }

  let title = "Route error";
  let message = "Unknown error";

  if (isRouteErrorResponse(err)) {
    title = `Error ${err.status}`;
    message = err.data || err.statusText;
  } else if (err instanceof Error) {
    message = err.message;
  } else {
    message = String(err);
  }

  return <Page fullWidth title={title}><ErrorState title={title} message={message} retryAction={{ content: "Try again", onAction: () => window.location.reload() }} helpAction={{ content: "Open support", url: "/app/support" }} /></Page>;
}

export const headers = (headersArgs) => boundary.headers(headersArgs);

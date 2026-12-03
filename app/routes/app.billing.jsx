// app/routes/app.billing.jsx
import { useEffect, useMemo, useState } from "react";
import { useFetcher, useLoaderData, useSearchParams } from "react-router";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  Text,
  Badge,
  Button,
  List,
  InlineStack,
  Banner,
  Divider,
  DataTable,
  Modal,
  ProgressBar,
} from "@shopify/polaris";

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

/**
 * Managed Pricing plan selection page:
 * https://admin.shopify.com/store/:store_handle/charges/:app_handle/pricing_plans
 * Docs: Shopify hosts plan selection page for managed pricing.
 */
function getPlanSelectionUrl({ shop, appHandle }) {
  const storeHandle = String(shop || "").replace(".myshopify.com", "");
  return `https://admin.shopify.com/store/${storeHandle}/charges/${appHandle}/pricing_plans`;
}

export const loader = async ({ request }) => {
  const { authenticate } = await import("../shopify.server.js");
  const { getBillingContext } = await import("../billing.gating.server.js");

  const { session, admin } = await authenticate.admin(request);
  const ctx = await getBillingContext({ shop: session.shop, admin });

  return jsonResponse({
    shop: session.shop,
    locale: new URL(request.url).searchParams.get("locale") || "en",
    billing: {
      planKey: ctx.planKey,
      isPro: ctx.isPro,
      mode: ctx.mode,
      free: ctx.free,
      activeSubscription: ctx.activeSubscription,
    },
  });
};

export const action = async ({ request }) => {
  const { authenticate } = await import("../shopify.server.js");
  const { getBillingContext } = await import("../billing.gating.server.js");

  const { session, admin } = await authenticate.admin(request);

  const form = await request.formData();
  const intent = String(form.get("intent") || "");

  // Managed pricing için handle env'den geliyor (Shopify Partner Dashboard -> App handle)
  const appHandle =
    process.env.SHOPIFY_APP_HANDLE ||
    process.env.SHOPIFY_APP_HANDLE?.trim() ||
    "ai-seo-assistant"; // fallback (istersen kaldır)

  try {
    // ✅ Start Monthly / Start Annual -> aynı Shopify plan seçim sayfasına gider
    if (intent === "subscribe_monthly" || intent === "subscribe_annual") {
      if (!process.env.SHOPIFY_APP_HANDLE) {
        return jsonResponse(
          {
            ok: false,
            error:
              "Missing SHOPIFY_APP_HANDLE env. Set it to your app handle (e.g. ai-seo-assistant).",
          },
          500
        );
      }

      const redirectUrl = getPlanSelectionUrl({
        shop: session.shop,
        appHandle: process.env.SHOPIFY_APP_HANDLE,
      });

      return jsonResponse({ ok: true, redirectUrl });
    }

    // ✅ Cancel / Manage Plan: Managed pricing'te iptal/upgrade/downgrade Shopify sayfasından yapılır.
    if (intent === "manage_plan") {
      if (!process.env.SHOPIFY_APP_HANDLE) {
        return jsonResponse(
          {
            ok: false,
            error:
              "Missing SHOPIFY_APP_HANDLE env. Set it to your app handle (e.g. ai-seo-assistant).",
          },
          500
        );
      }

      const redirectUrl = getPlanSelectionUrl({
        shop: session.shop,
        appHandle: process.env.SHOPIFY_APP_HANDLE,
      });

      return jsonResponse({ ok: true, redirectUrl });
    }

    if (intent === "reset_usage") {
      if (process.env.NODE_ENV === "production") {
        return jsonResponse({ ok: false, error: "Not allowed in production" }, 403);
      }
      const { resetFreeUsageMonthly } = await import("../billing.usage.server.js");
      await resetFreeUsageMonthly(session.shop);
      return jsonResponse({ ok: true });
    }

    // refresh / re-check (opsiyonel)
    if (intent === "refresh") {
      const ctx = await getBillingContext({ shop: session.shop, admin });
      return jsonResponse({
        ok: true,
        billing: {
          planKey: ctx.planKey,
          isPro: ctx.isPro,
          mode: ctx.mode,
          free: ctx.free,
          activeSubscription: ctx.activeSubscription,
        },
      });
    }

    return jsonResponse({ ok: false, error: "Unknown intent" }, 400);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[BILLING] action error:", e);
    return jsonResponse({ ok: false, error: msg }, 500);
  }
};

export default function Billing() {
  const { billing, locale } = useLoaderData();
  const fetcher = useFetcher();
  const [searchParams] = useSearchParams();
  const [billingState, setBillingState] = useState(billing);
  const [pendingIntent, setPendingIntent] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const currentBilling = billingState || billing;
  const free = currentBilling?.free || { used: 0, remaining: 0, limit: 0, month: "" };
  const proActive = Boolean(currentBilling?.isPro);
  const usagePercent = free.limit > 0 ? Math.min(100, Math.round((free.used / free.limit) * 100)) : 0;
  const isSubmitting = fetcher.state !== "idle";
  const billingStatus = searchParams.get("billing");
  const isTurkish = String(locale || "en").toLowerCase().startsWith("tr");
  const monthlyPrice = new Intl.NumberFormat(isTurkish ? "tr-TR" : "en-US", { style: "currency", currency: "USD" }).format(19.9);
  const annualPrice = new Intl.NumberFormat(isTurkish ? "tr-TR" : "en-US", { style: "currency", currency: "USD" }).format(200);

  const error = fetcher.data?.ok === false ? fetcher.data?.error : null;

  // ✅ Redirect gerekiyorsa embedded olduğu için top-window'a yönlendir
  useEffect(() => {
    if (fetcher.data?.billing) setBillingState((previous) => ({ ...previous, ...fetcher.data.billing }));
    const redirectUrl = fetcher.data?.redirectUrl;
    if (!redirectUrl) return;

    try {
      if (window.top) window.top.location.href = redirectUrl;
      else window.location.href = redirectUrl;
    } catch (_e) {
      window.location.href = redirectUrl;
    }
  }, [fetcher.data]);

  const usageText = `${free.used}/${free.limit} used · ${free.remaining} remaining`;
  const monthLabel = free.month ? `Resets monthly (period: ${free.month})` : "Resets monthly";

  const freeFeatures = useMemo(
    () => [
      "10 AI generations / month (products or images)",
      "Product meta title & description",
      "Image ALT text with AI image analysis",
      "Generation history",
      "Basic support",
    ],
    []
  );

  const proFeatures = useMemo(
    () => [
      "Unlimited product and image generations",
      "Blog article SEO generation",
      "Bulk generate + bulk apply/publish",
      "Advanced filters & interactive tables",
      "Priority queue processing",
      "Retry failed items",
      "Detailed error insights",
    ],
    []
  );

  const comparisonRows = useMemo(() => [
    ["AI generations (products + images)", "10 / month", "Unlimited"],
    ["Image ALT generation", "Included", "Included"],
    ["Blog article SEO", "—", "Included"],
    ["Bulk apply and publish", "—", "Included"],
    ["Advanced filters and retry", "Basic", "Advanced"],
    ["Support", "Basic", "Priority"],
  ], []);

  const openConfirmation = (intent) => {
    setPendingIntent(intent);
    setConfirmOpen(true);
  };

  const confirmPlanAction = () => {
    if (!pendingIntent) return;
    setConfirmOpen(false);
    const data = new FormData();
    data.set("intent", pendingIntent);
    fetcher.submit(data, { method: "post" });
    setPendingIntent(null);
  };

  const refreshBilling = () => {
    const data = new FormData();
    data.set("intent", "refresh");
    fetcher.submit(data, { method: "post" });
  };

  useEffect(() => {
    if (billingStatus === "success") refreshBilling();
  }, [billingStatus]);

  const confirmationCopy = pendingIntent === "manage_plan"
    ? { title: "Open Shopify billing", body: "You will leave the app and manage your subscription on Shopify's secure billing page.", action: "Continue" }
    : { title: pendingIntent === "subscribe_annual" ? "Start annual Pro plan" : "Start monthly Pro plan", body: "You will review the selected plan and approve billing on Shopify's secure checkout page.", action: "Continue to Shopify" };

  return (
    <Page fullWidth title="Billing">
      <BlockStack gap="400">
        {billingStatus === "success" ? <Banner tone="success" title="Billing updated">Your plan status was refreshed after returning from Shopify.</Banner> : null}
        {billingStatus === "cancelled" ? <Banner tone="warning" title="Billing action cancelled">No subscription changes were made.</Banner> : null}
        {error ? (
          <Banner tone="critical" title="Billing error">
            <Text as="p" variant="bodyMd">
              {String(error)}
            </Text>
            <InlineStack gap="200">
              <Button onClick={refreshBilling} loading={isSubmitting}>Retry</Button>
              <Button url="/app/support">Contact support</Button>
            </InlineStack>
          </Banner>
        ) : null}

        <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center" wrap>
              <BlockStack gap="100">
                <Text as="h2" variant="headingMd">Current plan and usage</Text>
                <Text as="p" tone="subdued">{proActive ? `${currentBilling?.activeSubscription?.name || "Pro"} subscription is active.` : "You are currently using the Free plan."}</Text>
              </BlockStack>
              <Badge tone={proActive ? "success" : "attention"}>{proActive ? "Pro · Active" : "Free · Current"}</Badge>
            </InlineStack>
            <ProgressBar progress={proActive ? 0 : usagePercent} tone={usagePercent >= 100 ? "critical" : usagePercent >= 80 ? "warning" : "highlight"} accessibilityLabel="Monthly usage" />
            <InlineStack align="space-between" wrap>
              <Text as="p" variant="bodySm">{proActive ? "Unlimited Pro generation access" : `Free usage: ${usageText}`}</Text>
              <Text as="p" variant="bodySm" tone="subdued">{proActive ? "Managed by Shopify" : monthLabel}</Text>
            </InlineStack>
            <InlineStack gap="200">
              <Button onClick={refreshBilling} loading={isSubmitting}>Refresh billing status</Button>
              {!proActive ? <Button variant="primary" onClick={() => openConfirmation("subscribe_monthly")}>Upgrade to Pro</Button> : <Button onClick={() => openConfirmation("manage_plan")}>Manage plan</Button>}
            </InlineStack>
          </BlockStack>
        </Card>

        {!proActive && usagePercent >= 80 ? (
          <Banner tone={usagePercent >= 100 ? "critical" : "warning"} title={usagePercent >= 100 ? "Free plan limit reached" : "Free plan limit is almost reached"}>
            <BlockStack gap="200">
              <Text as="p">{usagePercent >= 100 ? "New Free plan generations are paused until the monthly reset. Upgrade to continue immediately." : `${free.remaining} Free plan generation${free.remaining === 1 ? "" : "s"} remaining this month.`}</Text>
              <InlineStack gap="200"><Button variant="primary" onClick={() => openConfirmation("subscribe_monthly")}>Upgrade to Pro</Button><Button url="/app/seo-tools">Open SEO Tools</Button></InlineStack>
            </BlockStack>
          </Banner>
        ) : null}

        <Layout>
          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between" blockAlign="center">
                  <BlockStack gap="100">
                    <Text variant="headingMd" as="h2">
                      {isTurkish ? "Free plan" : "Free Plan"}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {isTurkish ? "Uygulamayı denemek için" : "For trying the app"}
                    </Text>
                  </BlockStack>
                  <Badge tone={!proActive ? "success" : undefined}>
                    {!proActive ? "Current" : "Available"}
                  </Badge>
                </InlineStack>

                <Divider />

                <BlockStack gap="150">
                  <Text as="p" variant="bodyMd">
                    <b>Monthly limit:</b> {free.limit} products
                  </Text>
                  <Text as="p" variant="bodyMd">
                    <b>Usage:</b> {usageText}
                  </Text>
                  <Text as="p" variant="bodySm" tone="subdued">
                    {monthLabel}
                  </Text>
                </BlockStack>

                <Divider />

                <BlockStack gap="150">
                  <Text as="h3" variant="headingSm">
                    {isTurkish ? "Özellikler" : "Features"}
                  </Text>
                  <List>
                    {freeFeatures.map((f) => (
                      <List.Item key={f}>{f}</List.Item>
                    ))}
                  </List>
                </BlockStack>

                <Divider />

                <fetcher.Form method="post">
                  <input type="hidden" name="intent" value="reset_usage" />
                  <Button tone="critical" variant="secondary" disabled={isSubmitting}>
                    Reset usage (dev)
                  </Button>
                </fetcher.Form>
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between" blockAlign="center">
                  <BlockStack gap="100">
                    <Text variant="headingMd" as="h2">
                      {isTurkish ? "Pro plan" : "Pro Plan"}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      {isTurkish ? "Sınırsız ve gelişmiş araçlar" : "Unlimited + advanced tools"}
                    </Text>
                  </BlockStack>
                  <Badge tone={proActive ? "success" : undefined}>
                    {proActive ? "Active" : "Upgrade"}
                  </Badge>
                </InlineStack>

                <Divider />

                <BlockStack gap="200">
                  <Text as="p" variant="bodyMd">
                    <b>{isTurkish ? "Aylık:" : "Monthly:"}</b> {monthlyPrice} / {isTurkish ? "ay" : "month"}
                  </Text>
                  <Text as="p" variant="bodyMd">
                    <b>{isTurkish ? "Yıllık:" : "Annual:"}</b> {annualPrice} / {isTurkish ? "yıl" : "year"}
                  </Text>
                </BlockStack>

                <Divider />

                <BlockStack gap="150">
                  <Text as="h3" variant="headingSm">
                    {isTurkish ? "Özellikler" : "Features"}
                  </Text>
                  <List>
                    {proFeatures.map((f) => (
                      <List.Item key={f}>{f}</List.Item>
                    ))}
                  </List>
                </BlockStack>

                <Divider />

                {!proActive ? (
                <InlineStack gap="200">
                    <Button variant="primary" onClick={() => openConfirmation("subscribe_monthly")} loading={isSubmitting} disabled={isSubmitting}>{isTurkish ? "Aylık başlat" : "Start Monthly"}</Button>
                    <Button variant="secondary" onClick={() => openConfirmation("subscribe_annual")} loading={isSubmitting} disabled={isSubmitting}>{isTurkish ? "Yıllık başlat" : "Start Annual"}</Button>
                  </InlineStack>
                ) : (
                  <Button variant="primary" onClick={() => openConfirmation("manage_plan")} loading={isSubmitting} disabled={isSubmitting}>{isTurkish ? "Planı yönet" : "Manage plan"}</Button>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        <Card>
          <BlockStack gap="300">
            <Text as="h2" variant="headingMd">Plan comparison</Text>
            <Text as="p" tone="subdued">Compare limits and included capabilities before choosing a plan.</Text>
            <DataTable columnContentTypes={["text", "text", "text"]} headings={["Capability", "Free", "Pro"]} rows={comparisonRows} />
          </BlockStack>
        </Card>
      </BlockStack>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title={confirmationCopy.title} primaryAction={{ content: confirmationCopy.action, onAction: confirmPlanAction, loading: isSubmitting }} secondaryActions={[{ content: "Cancel", onAction: () => setConfirmOpen(false) }]}>
        <Modal.Section>
          <BlockStack gap="300">
            <Text as="p">{confirmationCopy.body}</Text>
            <Text as="p" variant="bodySm" tone="subdued">Current plan: {proActive ? "Pro" : "Free"} · Monthly usage: {usageText}</Text>
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}

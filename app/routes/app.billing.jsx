// app/routes/app.billing.jsx
import { useUiText } from "../ui-text.js";
import { useEffect, useMemo, useState } from "react";
import { useFetcher, useLoaderData, useSearchParams } from "react-router";
import {
  Page,
  Card,
  BlockStack,
  Box,
  Text,
  Badge,
  Button,
  Icon,
  InlineGrid,
  InlineStack,
  Banner,
  Divider,
  Modal,
  ProgressBar,
} from "@shopify/polaris";
import { CheckIcon } from "@shopify/polaris-icons";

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
    // The usage reset only works outside production, so only show it there.
    showDevTools: process.env.NODE_ENV !== "production",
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
  const L = useUiText();
  const { billing, locale, showDevTools } = useLoaderData();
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

  const usageText = L("{used}/{limit} used · {remaining} remaining", { used: free.used, limit: free.limit, remaining: free.remaining });
  const monthLabel = free.month ? L("Resets monthly (period: {month})", { month: free.month }) : L("Resets monthly");

  const freeFeatures = useMemo(
    () => [
      L("{n} AI generations (products or images)", { n: free.limit || 10 }),
      L("Product meta title & description"),
      L("Image ALT text with AI image analysis"),
      L("Generation history"),
      L("Basic support"),
    ],
    []
  );

  const proFeatures = useMemo(
    () => [
      L("Unlimited product and image generations"),
      L("Blog article SEO generation"),
      L("Bulk generate + bulk apply/publish"),
      L("Advanced filters & interactive tables"),
      L("Priority queue processing"),
      L("Retry failed items"),
      L("Detailed error insights"),
    ],
    []
  );

  // Yearly price vs. paying monthly for 12 months.
  const annualSavingsPercent = Math.round((1 - 200 / (19.9 * 12)) * 100);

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
    ? { title: L("Open Shopify billing"), body: L("You will leave the app and manage your subscription on Shopify's secure billing page."), action: L("Continue") }
    : { title: pendingIntent === "subscribe_annual" ? L("Start annual Pro plan") : L("Start monthly Pro plan"), body: L("You will review the selected plan and approve billing on Shopify's secure checkout page."), action: L("Continue to Shopify") };

  const renderFeatures = (items) => (
    <BlockStack gap="150">
      {items.map((item) => (
        <InlineStack key={item} gap="200" blockAlign="start" wrap={false}>
          <Box><Icon source={CheckIcon} tone="success" /></Box>
          <Text as="span">{item}</Text>
        </InlineStack>
      ))}
    </BlockStack>
  );

  return (
    <Page title={L("Billing")}>
      <BlockStack gap="400">
        {billingStatus === "success" ? <Banner tone="success" title={L("Billing updated")}>{L("Your plan status was refreshed after returning from Shopify.")}</Banner> : null}
        {billingStatus === "cancelled" ? <Banner tone="warning" title={L("Billing action cancelled")}>{L("No subscription changes were made.")}</Banner> : null}
        {error ? (
          <Banner tone="critical" title={L("Billing error")}>
            <BlockStack gap="200">
              <Text as="p" variant="bodyMd">{String(error)}</Text>
              <InlineStack gap="200">
                <Button onClick={refreshBilling} loading={isSubmitting}>{L("Retry")}</Button>
                <Button url="/app/support">{L("Contact support")}</Button>
              </InlineStack>
            </BlockStack>
          </Banner>
        ) : null}

        <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
              <BlockStack gap="050">
                <Text as="h2" variant="headingMd">{L("Current plan and usage")}</Text>
                <Text as="p" tone="subdued">{proActive ? L("{name} subscription is active.", { name: currentBilling?.activeSubscription?.name || "Pro" }) : L("You are currently using the Free plan.")}</Text>
              </BlockStack>
              <Badge tone={proActive ? "success" : "attention"}>{proActive ? L("Pro · Active") : L("Free · Current")}</Badge>
            </InlineStack>
            {proActive ? (
              <Text as="p">{L("Unlimited Pro generation access")}</Text>
            ) : (
              <BlockStack gap="150">
                <ProgressBar progress={usagePercent} tone={usagePercent >= 100 ? "critical" : "highlight"} size="small" accessibilityLabel={L("Monthly usage")} />
                <InlineStack align="space-between" wrap>
                  <Text as="p" variant="bodySm">{usageText}</Text>
                  <Text as="p" variant="bodySm" tone="subdued">{monthLabel}</Text>
                </InlineStack>
              </BlockStack>
            )}
            <InlineStack gap="200" align="end">
              <Button variant="plain" onClick={refreshBilling} loading={isSubmitting}>{L("Refresh billing status")}</Button>
              {proActive ? <Button onClick={() => openConfirmation("manage_plan")}>{L("Manage plan")}</Button> : null}
            </InlineStack>
          </BlockStack>
        </Card>

        {!proActive && usagePercent >= 80 ? (
          <Banner tone={usagePercent >= 100 ? "critical" : "warning"} title={usagePercent >= 100 ? L("Free plan limit reached") : L("Free plan limit is almost reached")}>
            <Text as="p">{usagePercent >= 100 ? L("New Free plan generations are paused until the monthly reset. Upgrade to continue immediately.") : L("{n} Free plan generations remaining this month.", { n: free.remaining })}</Text>
          </Banner>
        ) : null}

        <InlineGrid columns={{ xs: 1, md: 2 }} gap="400">
          <Card>
            <BlockStack gap="400">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingLg">{L("Free")}</Text>
                {!proActive ? <Badge tone="success">{L("Current plan")}</Badge> : null}
              </InlineStack>
              <BlockStack gap="050">
                <Text as="p" variant="heading2xl">$0</Text>
                <Text as="p" tone="subdued">{L("For trying the app")}</Text>
              </BlockStack>
              <Divider />
              {renderFeatures(freeFeatures)}
              {showDevTools ? (
                <fetcher.Form method="post">
                  <input type="hidden" name="intent" value="reset_usage" />
                  <Button tone="critical" variant="plain" submit disabled={isSubmitting}>Reset usage (dev)</Button>
                </fetcher.Form>
              ) : null}
            </BlockStack>
          </Card>

          <Card background={proActive ? undefined : "bg-surface-secondary"}>
            <BlockStack gap="400">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingLg">{L("Pro")}</Text>
                <Badge tone={proActive ? "success" : "info"}>{proActive ? L("Current plan") : L("Recommended")}</Badge>
              </InlineStack>
              <BlockStack gap="050">
                <InlineStack gap="100" blockAlign="end">
                  <Text as="p" variant="heading2xl">{monthlyPrice}</Text>
                  <Text as="p" tone="subdued">{L("/ month")}</Text>
                </InlineStack>
                <Text as="p" tone="subdued">{L("or {price} / year (save {n}%)", { price: annualPrice, n: annualSavingsPercent })}</Text>
              </BlockStack>
              <Divider />
              {renderFeatures(proFeatures)}
              {proActive ? (
                <Button onClick={() => openConfirmation("manage_plan")} loading={isSubmitting}>{L("Manage plan")}</Button>
              ) : (
                <BlockStack gap="200">
                  <Button variant="primary" size="large" fullWidth onClick={() => openConfirmation("subscribe_monthly")} loading={isSubmitting}>{L("Upgrade to Pro")}</Button>
                  <Button variant="plain" onClick={() => openConfirmation("subscribe_annual")} disabled={isSubmitting}>{L("Choose yearly billing")}</Button>
                </BlockStack>
              )}
            </BlockStack>
          </Card>
        </InlineGrid>

        <Text as="p" variant="bodySm" tone="subdued" alignment="center">
          {L("Charges are added to your Shopify bill. You can change or cancel your plan at any time from Shopify.")}
        </Text>
      </BlockStack>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title={confirmationCopy.title} primaryAction={{ content: confirmationCopy.action, onAction: confirmPlanAction, loading: isSubmitting }} secondaryActions={[{ content: L("Cancel"), onAction: () => setConfirmOpen(false) }]}>
        <Modal.Section>
          <BlockStack gap="300">
            <Text as="p">{confirmationCopy.body}</Text>
            <Text as="p" variant="bodySm" tone="subdued">{`${L("Current plan")}: ${proActive ? L("Pro") : L("Free")}${proActive ? "" : ` · ${usageText}`}`}</Text>
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}

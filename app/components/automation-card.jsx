import { useEffect, useState } from "react";
import { RelativeTime } from "./relative-time.jsx";
import { useFetcher } from "react-router";
import { Badge, Banner, BlockStack, Button, Card, Checkbox, InlineStack, Select, Text } from "@shopify/polaris";

function formatDate(value, isTurkish) {
  if (!value) return null;
  try {
    return new Date(value).toLocaleString(isTurkish ? "tr-TR" : "en-US", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return null;
  }
}

/** Settings card for automatic mode (Pro). */
export function AutomationCard({ automation, isPro, isTurkish, billingUrl = "/app/billing" }) {
  const fetcher = useFetcher();
  const [mode, setMode] = useState(automation?.mode || "off");
  const [includeAlt, setIncludeAlt] = useState(automation?.includeAlt ?? true);
  const saving = fetcher.state !== "idle";
  const saved = fetcher.data?.ok && fetcher.data?.intent === "save_automation";
  const error = fetcher.data?.ok === false && fetcher.data?.intent === "save_automation" ? fetcher.data.error : null;
  const dirty = mode !== (automation?.mode || "off") || includeAlt !== (automation?.includeAlt ?? true);

  useEffect(() => {
    setMode(automation?.mode || "off");
    setIncludeAlt(automation?.includeAlt ?? true);
  }, [automation?.mode, automation?.includeAlt]);

  const save = () => {
    const form = new FormData();
    form.set("intent", "save_automation");
    form.set("mode", mode);
    form.set("includeAlt", includeAlt ? "true" : "false");
    fetcher.submit(form, { method: "post" });
  };

  const options = [
    { label: isTurkish ? "Kapalı" : "Off", value: "off" },
    { label: isTurkish ? "Taslak hazırla, ben onaylayayım" : "Prepare drafts for my review", value: "draft" },
    { label: isTurkish ? "Otomatik yayınla" : "Publish automatically", value: "publish" },
  ];
  const lastRun = formatDate(automation?.lastRunAt, isTurkish);
  const stats = automation?.stats;

  return (
    <Card>
      <BlockStack gap="300">
        <InlineStack gap="200" blockAlign="center">
          <Text id="automatic-mode" as="h2" variant="headingMd">{isTurkish ? "Otomatik mod" : "Automatic mode"}</Text>
          <Badge tone={isPro ? "success" : "info"}>Pro</Badge>
          {automation?.mode && automation.mode !== "off" ? <Badge tone="success">{isTurkish ? "Açık" : "On"}</Badge> : null}
        </InlineStack>
        <Text as="p" tone="subdued">
          {isTurkish
            ? "Yeni eklenen veya güncellenen ürün, koleksiyon ve sayfalarda eksik meta başlık ve meta açıklamalar, ürünlerde de eksik görsel ALT metinleri yaklaşık 15 dakikada bir otomatik hazırlanır. Sizin yazdığınız mevcut metinlere asla dokunulmaz."
            : "Missing meta titles and descriptions on new or updated products, collections and pages, plus missing product image ALT text, are prepared automatically about every 15 minutes. Text you have already written is never overwritten."}
        </Text>
        {!isPro ? (
          <Banner tone="info" action={{ content: isTurkish ? "Planları görüntüle" : "View plans", url: billingUrl }}>
            {isTurkish ? "Otomatik mod Pro planında kullanılabilir." : "Automatic mode is available on the Pro plan."}
          </Banner>
        ) : (
          <BlockStack gap="300">
            <Select label={isTurkish ? "Mod" : "Mode"} options={options} value={mode} onChange={setMode} />
            <Checkbox
              label={isTurkish ? "Eksik görsel ALT metinlerini de hazırla" : "Also prepare missing image ALT text"}
              checked={includeAlt}
              onChange={setIncludeAlt}
              disabled={mode === "off"}
            />
            {mode === "publish" ? (
              <Text as="p" variant="bodySm" tone="subdued">
                {isTurkish
                  ? "Üretilen metinler onay beklemeden mağazanıza yazılır. Her işlemi Üretim Geçmişi'nden inceleyip geri alabilirsiniz."
                  : "Generated text is written to your store without review. You can inspect and undo every run from Generation History."}
              </Text>
            ) : null}
            {automation?.lastError && automation.lastError !== "PRO_REQUIRED" ? (
              <Banner tone="warning">{isTurkish ? `Son çalıştırmada hata: ${automation.lastError}` : `Last run error: ${automation.lastError}`}</Banner>
            ) : null}
            {error ? <Banner tone="critical">{error}</Banner> : null}
            <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
              <Text as="p" variant="bodySm" tone="subdued">
                {lastRun ? <>{isTurkish ? "Son kontrol: " : "Last check: "}<RelativeTime value={automation.lastRunAt} locale={isTurkish ? "tr" : "en"} /></> : null}
                {stats && stats.generated ? ` · ${isTurkish ? `Son 30 günde ${stats.generated} öğe hazırlandı, ${stats.published} yayınlandı` : `Last 30 days: ${stats.generated} prepared, ${stats.published} published`}` : null}
              </Text>
              <InlineStack gap="200" blockAlign="center">
                {saved && !dirty ? <Text as="span" tone="success">{isTurkish ? "Kaydedildi" : "Saved"}</Text> : null}
                <Button variant="primary" onClick={save} loading={saving} disabled={!dirty}>{isTurkish ? "Kaydet" : "Save"}</Button>
              </InlineStack>
            </InlineStack>
          </BlockStack>
        )}
      </BlockStack>
    </Card>
  );
}

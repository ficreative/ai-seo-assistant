import { useEffect, useMemo, useState } from "react";
import {
  useFetcher,
  useLoaderData,
  useRouteError,
  isRouteErrorResponse,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { createTranslator } from "../i18n.js";
import { defaultOutputLanguage } from "../output-language.js";
import { AutomationCard } from "../components/automation-card.jsx";
import {
  Page,
  Layout,
  Card,
  Box,
  FormLayout,
  TextField,
  Select,
  Text,
  Button,
  Banner,
  BlockStack,
  InlineStack,
  Divider,
  Checkbox,
  Modal,
} from "@shopify/polaris";

/**
 * Settings (Sprint 2 - Paket 1)
 * - Per-shop settings persisted in Shopify Metafield.
 * - Removes localStorage dependency (multi-device friendly).
 */

const SETTINGS_NAMESPACE = "ai_seo_assistant";
const SETTINGS_KEY = "settings";

/** ----------------------- server helpers ----------------------- **/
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
  const shop = json?.data?.shop;
  const raw = shop?.metafield?.value;

  let settings = null;
  if (raw) {
    try {
      settings = JSON.parse(raw);
    } catch {
      settings = null;
    }
  }
  return { shopId: shop?.id, settings };
}

async function setSettingsMetafield(admin, shopId, settingsObj) {
  const mutation = `#graphql
    mutation SetAiSeoAssistantSettings($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields { id }
        userErrors { field message }
      }
    }`;

  const value = JSON.stringify(settingsObj ?? {});
  const base = {
    ownerId: shopId,
    namespace: SETTINGS_NAMESPACE,
    key: SETTINGS_KEY,
    value,
  };

  // Try json first, fallback to json_string if needed
  for (const type of ["json", "json_string"]) {
    const res = await admin.graphql(mutation, {
      variables: { metafields: [{ ...base, type }] },
    });
    const json = await res.json();
    const errs = json?.data?.metafieldsSet?.userErrors || [];
    if (!errs.length) return { ok: true };
    // If type is invalid, try next type; otherwise return errors
    const typeErr = errs.some((e) => String(e?.message || "").toLowerCase().includes("type"));
    if (!typeErr) return { ok: false, errors: errs };
  }

  return { ok: false, errors: [{ message: "Failed to save settings metafield" }] };
}

/** ----------------------- Remix/Router loaders ----------------------- **/
export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const { getBillingContext } = await import("../billing.gating.server.js");
  const { getAutomationSetting, getAutomationStats } = await import("../automation.server.js");
  const [{ settings }, billing, automationRow, stats] = await Promise.all([
    getSettingsFromMetafield(admin),
    getBillingContext({ shop: session.shop, admin }),
    getAutomationSetting(session.shop),
    getAutomationStats(session.shop),
  ]);
  const automation = automationRow
    ? { mode: automationRow.mode, includeAlt: automationRow.includeAlt, lastRunAt: automationRow.lastRunAt, lastError: automationRow.lastError, stats }
    : { mode: "off", includeAlt: true, stats };
  return { settings: settings || null, locale: new URL(request.url).searchParams.get("locale") || "en", isPro: Boolean(billing.isPro), automation };
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");

  if (intent === "save_automation") {
    const { getBillingContext } = await import("../billing.gating.server.js");
    const { saveAutomationSetting } = await import("../automation.server.js");
    const mode = String(form.get("mode") || "off");
    const billing = await getBillingContext({ shop: session.shop, admin });
    if (mode !== "off" && !billing.isPro) return { ok: false, intent, error: "Automatic mode requires the Pro plan." };
    await saveAutomationSetting(session.shop, { mode, includeAlt: String(form.get("includeAlt")) === "true" });
    return { ok: true, intent };
  }

  if (intent !== "save_settings") {
    return { ok: false, error: "Unknown intent" };
  }

  const raw = String(form.get("settingsJson") || "{}");
  let settings = {};
  try {
    settings = JSON.parse(raw);
  } catch {
    settings = {};
  }

  const { shopId } = await getSettingsFromMetafield(admin);
  if (!shopId) return { ok: false, error: "Shop not found" };

  const result = await setSettingsMetafield(admin, shopId, settings);
  if (!result.ok) {
    return { ok: false, error: "Failed to save settings", details: result.errors || [] };
  }

  return { ok: true };
};

export default function Settings() {
  const { settings, locale, isPro, automation } = useLoaderData();
  const t = createTranslator(locale);
  const isTurkish = String(locale || "en").toLowerCase().startsWith("tr");
  const fetcher = useFetcher();

  const defaults = useMemo(
    () => ({
      language: defaultOutputLanguage(locale),
      tone: "default",
      maxLength: "standard",
      apiMode: "auto",

      // Brand voice & rules (Sprint D)
      brandName: "",
      brandVoice: "",
      targetKeyword: "",
      requiredKeywords: "", // comma-separated
      bannedWords: "", // comma-separated
      allowEmojis: false,
      capitalization: "titlecase", // titlecase | sentence | uppercase | none
      titleMaxChars: "60",
      descriptionMaxChars: "160",

      // Optional templates (use placeholders: {productTitle}, {brand}, {keyword})
      titleTemplate: "",
      descriptionTemplate: "",
    }),
    [locale],
  );

  const [form, setForm] = useState(defaults);
  const [savedForm, setSavedForm] = useState(defaults);
  const [saved, setSaved] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const isDirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(savedForm), [form, savedForm]);
  const changedFields = useMemo(() => Object.keys(form).filter((key) => String(form[key] ?? "") !== String(savedForm[key] ?? "")), [form, savedForm]);
  const validationErrors = useMemo(() => {
    const errors = {};
    const titleLimit = Number(form.titleMaxChars);
    const descriptionLimit = Number(form.descriptionMaxChars);
    if (!Number.isInteger(titleLimit) || titleLimit < 20 || titleLimit > 200) errors.titleMaxChars = isTurkish ? "20 ile 200 arasında bir değer girin." : "Enter a value between 20 and 200.";
    if (!Number.isInteger(descriptionLimit) || descriptionLimit < 50 || descriptionLimit > 320) errors.descriptionMaxChars = isTurkish ? "50 ile 320 arasında bir değer girin." : "Enter a value between 50 and 320.";
    if (String(form.titleTemplate || "").includes("{") && !String(form.titleTemplate || "").includes("}")) errors.titleTemplate = isTurkish ? "Şablon parantezlerini tamamlayın." : "Complete the template braces.";
    if (String(form.descriptionTemplate || "").includes("{") && !String(form.descriptionTemplate || "").includes("}")) errors.descriptionTemplate = isTurkish ? "Şablon parantezlerini tamamlayın." : "Complete the template braces.";
    return errors;
  }, [form, isTurkish]);
  const hasValidationErrors = Object.keys(validationErrors).length > 0;

  useEffect(() => {
    const next = { ...defaults, ...(settings || {}) };
    setForm(next);
    setSavedForm(next);
  }, [defaults, settings]);

  useEffect(() => {
    const onBeforeUnload = (event) => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (fetcher?.data?.ok) {
      setSavedForm(form);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    }
  }, [fetcher?.data]);

  const set = (key) => (value) => {
    setSaved(false);
    setForm((p) => ({ ...p, [key]: value }));
  };

  const submitSave = () => {
    const fd = new FormData();
    fd.set("intent", "save_settings");
    fd.set("settingsJson", JSON.stringify(form || {}));
    fetcher.submit(fd, { method: "post" });
  };

  const onSave = () => {
    if (isDirty && !hasValidationErrors) setPreviewOpen(true);
  };
  const resetDefaults = () => {
    setForm({ ...defaults });
    setSaved(false);
  };

  return (
    <Page title={t("settings")} fullWidth>
      <Layout>
        <Layout.Section>
          <Box paddingBlockEnd="400">
            <AutomationCard automation={automation} isPro={isPro} isTurkish={isTurkish} />
          </Box>
          <Card>
            <BlockStack gap="400">
              {saved && (
                  <Banner tone="success" title={isTurkish ? "Kaydedildi" : "Saved"}>
                  {isTurkish ? "Ayarlar başarıyla kaydedildi." : "Settings saved successfully."}
                  </Banner>
                )}

              {isDirty ? <Banner tone="warning" title={isTurkish ? "Kaydedilmemiş değişiklikler" : "Unsaved changes"}>{isTurkish ? "Bu sayfadan ayrılmadan veya kaydetmeden önce değişiklikleri inceleyin." : "Review the changes before leaving this page or saving."}</Banner> : null}

              {fetcher?.data?.ok === false && (
                <Banner tone="critical" title={isTurkish ? "Kaydetme başarısız" : "Save failed"}>
                  {fetcher?.data?.error || (isTurkish ? "Bilinmeyen hata" : "Unknown error")}
                </Banner>
              )}

              {hasValidationErrors ? (
                <Banner tone="critical" title={isTurkish ? "Ayarları kontrol edin" : "Check your settings"}>
                  <Text as="p" variant="bodySm">{isTurkish ? "Kaydetmeden önce hatalı alanları düzeltin." : "Fix the highlighted fields before saving."}</Text>
                </Banner>
              ) : null}

              <BlockStack gap="200">
                <Text as="h2" variant="headingMd">{isTurkish ? "Ayar bölümleri" : "Settings sections"}</Text>
                <Text as="p" variant="bodySm" tone="subdued">{isTurkish ? "Bir bölüme hızlıca gidin." : "Jump to a section."}</Text>
                <InlineStack gap="200" wrap>
                  <Button variant="plain" url="#generation-defaults">{isTurkish ? "Üretim varsayılanları" : "Generation defaults"}</Button>
                  <Button variant="plain" url="#brand-voice">{isTurkish ? "Marka dili ve kurallar" : "Brand voice & rules"}</Button>
                  <Button variant="plain" url="#templates">{isTurkish ? "Şablonlar" : "Templates"}</Button>
                </InlineStack>
              </BlockStack>

              <FormLayout>
                <Text id="generation-defaults" as="h2" variant="headingMd">{isTurkish ? "Üretim varsayılanları" : "Generation defaults"}</Text>
                <Select
                  label={isTurkish ? "AI çıktı dili" : "AI output language"}
                  options={[
                    { label: "English (en)", value: "en" },
                    { label: "Turkish (tr)", value: "tr" },
                    { label: "German (de)", value: "de" },
                    { label: "French (fr)", value: "fr" },
                    { label: "Spanish (es)", value: "es" },
                    { label: "Italian (it)", value: "it" },
                    { label: "Dutch (nl)", value: "nl" },
                    { label: "Portuguese (pt)", value: "pt" },
                  ]}
                  value={form.language}
                  onChange={set("language")}
                />
                <Text as="p" variant="bodySm" tone="subdued">
                  {isTurkish ? "Üretilen SEO başlıklarının, açıklamaların, ALT metinlerinin ve blog içeriklerinin dilini belirler. Shopify Admin veya uygulama arayüzü dilini değiştirmez." : "Controls the language of AI-generated SEO titles, descriptions, ALT text, and blog content. It does not change the Shopify Admin or app interface language."}
                </Text>
                {form.language !== savedForm.language ? <Banner tone="info" title={isTurkish ? "Dil önizlemesi" : "Language preview"}>{isTurkish ? `Yeni üretimler ${form.language.toUpperCase()} dilinde hazırlanacak. Kaydedince tüm üretim ekranlarında kullanılır.` : `New generations will use ${String(form.language).toUpperCase()}. Save to apply it across generation screens.`}</Banner> : null}

                <Select
                  label={isTurkish ? "Ton" : "Tone"}
                  options={[
                    { label: isTurkish ? "Varsayılan" : "Default", value: "default" },
                    { label: isTurkish ? "Profesyonel" : "Professional", value: "professional" },
                    { label: isTurkish ? "Samimi" : "Friendly", value: "friendly" },
                    { label: isTurkish ? "Premium" : "Luxury", value: "luxury" },
                    { label: isTurkish ? "Eğlenceli" : "Playful", value: "playful" },
                  ]}
                  value={form.tone}
                  onChange={set("tone")}
                />

                <Select
                  label={isTurkish ? "Maksimum uzunluk" : "Max length"}
                  options={[
                    { label: isTurkish ? "Standart" : "Standard", value: "standard" },
                    { label: isTurkish ? "Kısa" : "Short", value: "short" },
                    { label: isTurkish ? "Uzun" : "Long", value: "long" },
                  ]}
                  value={form.maxLength}
                  onChange={set("maxLength")}
                />

                <Select
                  label={isTurkish ? "API modu" : "API mode"}
                  options={[
                    { label: isTurkish ? "Otomatik" : "Auto", value: "auto" },
                    { label: isTurkish ? "Hızlı" : "Fast", value: "fast" },
                    { label: isTurkish ? "Kalite" : "Quality", value: "quality" },
                  ]}
                  value={form.apiMode}
                  onChange={set("apiMode")}
                />

                <Divider />
                <Text id="brand-voice" as="h2" variant="headingMd">{isTurkish ? "Marka dili ve kurallar" : "Brand voice & rules"}</Text>

                <TextField
                  label={isTurkish ? "Marka adı" : "Brand name"}
                  value={form.brandName}
                  onChange={set("brandName")}
                  autoComplete="off"
                  helpText={isTurkish ? "İsteğe bağlıdır; istemlerde ve şablonlarda kullanılır." : "Optional. Used in prompts and templates."}
                />

                <TextField
                  label={isTurkish ? "Marka dili (kurallar)" : "Brand voice (guidelines)"}
                  value={form.brandVoice}
                  onChange={set("brandVoice")}
                  autoComplete="off"
                  multiline={4}
                  helpText={isTurkish ? "Tonunuzu, stil kurallarınızı, yapılacakları/yapılmayacakları ve örnek ifadeleri yazın." : "Write your tone, style rules, do/don't, example phrases, etc."}
                />

                <TextField
                  label={isTurkish ? "Hedef anahtar kelime" : "Target keyword"}
                  value={form.targetKeyword}
                  onChange={set("targetKeyword")}
                  autoComplete="off"
                  helpText={isTurkish ? "İsteğe bağlıdır; asistan doğal biçimde eklemeye çalışır." : "Optional. The assistant will try to include it naturally."}
                />

                <TextField
                  label={isTurkish ? "Zorunlu anahtar kelimeler (virgülle ayırın)" : "Required keywords (comma-separated)"}
                  value={form.requiredKeywords}
                  onChange={set("requiredKeywords")}
                  autoComplete="off"
                  helpText={isTurkish ? "Örnek: çekmece rayı, teleskopik ray, frenli" : "Example: drawer slide, telescopic rail, soft close"}
                />

                <TextField
                  label={isTurkish ? "Yasaklı kelimeler (virgülle ayırın)" : "Banned words (comma-separated)"}
                  value={form.bannedWords}
                  onChange={set("bannedWords")}
                  autoComplete="off"
                  helpText={isTurkish ? "Başlıkta veya açıklamada görünmemesi gereken kelimeler." : "Words that should not appear in title/description."}
                />

                <Checkbox
                  label={isTurkish ? "Emojilere izin ver" : "Allow emojis"}
                  checked={Boolean(form.allowEmojis)}
                  onChange={(v) => set("allowEmojis")(Boolean(v))}
                />

                <Select
                  label={isTurkish ? "Büyük/küçük harf kullanımı" : "Capitalization"}
                  options={[
                    { label: isTurkish ? "Başlık biçimi" : "Title Case", value: "titlecase" },
                    { label: isTurkish ? "Cümle biçimi" : "Sentence case", value: "sentence" },
                    { label: "UPPERCASE", value: "uppercase" },
                    { label: isTurkish ? "Tercih yok" : "No preference", value: "none" },
                  ]}
                  value={form.capitalization}
                  onChange={set("capitalization")}
                />

                <FormLayout.Group condensed>
                  <TextField
                    label={isTurkish ? "SEO başlığı maksimum karakter" : "SEO title max chars"}
                    type="number"
                    value={String(form.titleMaxChars || "60")}
                    onChange={set("titleMaxChars")}
                    autoComplete="off"
                    error={validationErrors.titleMaxChars}
                  />
                  <TextField
                    label={isTurkish ? "SEO açıklaması maksimum karakter" : "SEO description max chars"}
                    type="number"
                    value={String(form.descriptionMaxChars || "160")}
                    onChange={set("descriptionMaxChars")}
                    autoComplete="off"
                    error={validationErrors.descriptionMaxChars}
                  />
                </FormLayout.Group>

                <Divider />
                <Text id="templates" as="h2" variant="headingMd">{isTurkish ? "Şablonlar (isteğe bağlı)" : "Templates (optional)"}</Text>

                <TextField
                  label={isTurkish ? "Başlık şablonu" : "Title template"}
                  value={form.titleTemplate}
                  onChange={set("titleTemplate")}
                  autoComplete="off"
                  helpText={isTurkish ? "Değişkenleri kullanın: {productTitle}, {brand}, {keyword}" : "Use placeholders: {productTitle}, {brand}, {keyword}"}
                  error={validationErrors.titleTemplate}
                />

                <TextField
                  label={isTurkish ? "Açıklama şablonu" : "Description template"}
                  value={form.descriptionTemplate}
                  onChange={set("descriptionTemplate")}
                  autoComplete="off"
                  multiline={3}
                  helpText={isTurkish ? "Değişkenleri kullanın: {productTitle}, {brand}, {keyword}" : "Use placeholders: {productTitle}, {brand}, {keyword}"}
                  error={validationErrors.descriptionTemplate}
                />

                <InlineStack align="space-between" gap="200" wrap>
                  <InlineStack gap="200" wrap>
                    <Button variant="primary" onClick={onSave} loading={fetcher.state !== "idle"} disabled={!isDirty || hasValidationErrors}>{t("save")} {isTurkish ? "ayarları" : "settings"}</Button>
                    <Button onClick={resetDefaults} disabled={!isDirty}>{isTurkish ? "Varsayılana dön" : "Reset to defaults"}</Button>
                  </InlineStack>
                  {isDirty ? <Text as="span" variant="bodySm" tone="warning">{isTurkish ? `${changedFields.length} alan değişti` : `${changedFields.length} fields changed`}</Text> : null}
                </InlineStack>
              </FormLayout>

              <Text as="p" variant="bodySm" tone="subdued">
                {isTurkish ? "Bu ayarlar mağaza bazında saklanır ve tüm cihazlarda uygulanır." : "These settings are stored per-shop and apply across devices."}
              </Text>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={isTurkish ? "Ayar değişikliklerini incele" : "Review settings changes"}
        primaryAction={{ content: isTurkish ? "Değişiklikleri kaydet" : "Save changes", onAction: () => { setPreviewOpen(false); submitSave(); }, loading: fetcher.state !== "idle" }}
        secondaryActions={[{ content: isTurkish ? "İptal" : "Cancel", onAction: () => setPreviewOpen(false) }]}
      >
        <Modal.Section>
          <BlockStack gap="300">
            <Text as="p">{isTurkish ? `${changedFields.length} ayar değişecek.` : `${changedFields.length} setting${changedFields.length === 1 ? "" : "s"} will change.`}</Text>
            {changedFields.map((key) => <Text key={key} as="p" variant="bodySm"><strong>{key}</strong>: {String(savedForm[key] ?? "—")} → {String(form[key] ?? "—")}</Text>)}
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}

/** ---------------- error boundary ---------------- */
export function ErrorBoundary() {
  const error = useRouteError();

  if (
    isRouteErrorResponse(error) &&
    error.status === 200 &&
    typeof error.data === "string" &&
    error.data.includes("cdn.shopify.com/shopifycloud/app-bridge.js")
  ) {
    return boundary.error(error);
  }

  let title = "Something went wrong";
  let message = "An unexpected error occurred.";

  if (isRouteErrorResponse(error)) {
    title = `Error ${error.status}`;
    message = error.statusText || message;
  } else if (error instanceof Error) {
    message = error.message;
  }

  return (
    <Page title="Settings" fullWidth>
      <Layout>
        <Layout.Section>
          <Banner tone="critical" title={title}>
            {message}
          </Banner>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

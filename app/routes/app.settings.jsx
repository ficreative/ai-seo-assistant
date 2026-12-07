import { useUiText } from "../ui-text.js";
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
const SAVE_BAR_ID = "settings-save-bar";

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

  return { ok: true, intent };
};

export default function Settings() {
  const L = useUiText();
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
    if (fetcher?.data?.ok && fetcher?.data?.intent !== "save_automation") {
      setSavedForm(form);
      try { window.shopify?.toast?.show(isTurkish ? "Ayarlar kaydedildi" : "Settings saved"); } catch { /* informational */ }
    }
  }, [fetcher?.data]);

  useEffect(() => {
    try {
      if (isDirty) window.shopify?.saveBar?.show(SAVE_BAR_ID);
      else window.shopify?.saveBar?.hide(SAVE_BAR_ID);
    } catch { /* App Bridge unavailable outside the Shopify Admin */ }
  }, [isDirty]);

  const discardChanges = () => setForm(savedForm);

  const set = (key) => (value) => setForm((p) => ({ ...p, [key]: value }));

  const submitSave = () => {
    const fd = new FormData();
    fd.set("intent", "save_settings");
    fd.set("settingsJson", JSON.stringify(form || {}));
    fetcher.submit(fd, { method: "post" });
  };

  const resetDefaults = () => setForm({ ...defaults });

  return (
    <Page title={t("settings")}>
      {/* Shopify's contextual save bar: appears on any change and blocks leaving with unsaved edits. */}
      <ui-save-bar id={SAVE_BAR_ID}>
        <button variant="primary" onClick={() => { if (!hasValidationErrors) submitSave(); }} disabled={hasValidationErrors || fetcher.state !== "idle" ? true : undefined}>{isTurkish ? "Kaydet" : "Save"}</button>
        <button onClick={discardChanges}>{isTurkish ? "Vazgeç" : "Discard"}</button>
      </ui-save-bar>
      <BlockStack gap="400">
        {fetcher?.data?.ok === false && fetcher?.data?.intent !== "save_automation" ? (
          <Banner tone="critical" title={isTurkish ? "Kaydetme başarısız" : "Save failed"}>
            {fetcher?.data?.error || L("Unknown error")}
          </Banner>
        ) : null}
        {hasValidationErrors ? (
          <Banner tone="critical" title={isTurkish ? "Ayarları kontrol edin" : "Check your settings"}>
            <Text as="p" variant="bodySm">{isTurkish ? "Kaydetmeden önce hatalı alanları düzeltin." : "Fix the highlighted fields before saving."}</Text>
          </Banner>
        ) : null}
      <Layout>
        <Layout.AnnotatedSection
          title={isTurkish ? "Otomatik mod" : "Automatic mode"}
          description={isTurkish ? "Yeni ve güncellenen ürün, koleksiyon ve sayfaların eksik SEO alanlarını arka planda doldurur." : "Fills missing SEO fields on new and updated products, collections and pages in the background."}
        >
          <AutomationCard automation={automation} isPro={isPro} isTurkish={isTurkish} />
        </Layout.AnnotatedSection>
        <Layout.AnnotatedSection
          title={isTurkish ? "Üretim varsayılanları" : "Generation defaults"}
          description={isTurkish ? "Yapay zekânın hangi dilde ve tonda yazacağını seçin." : "Choose the language and tone the AI writes in."}
        >
          <Card>
            <FormLayout>
                <Select
                  label={isTurkish ? "AI çıktı dili" : "AI output language"}
                  options={[
                    { label: L("English (en)"), value: "en" },
                    { label: L("Turkish (tr)"), value: "tr" },
                    { label: L("German (de)"), value: "de" },
                    { label: L("French (fr)"), value: "fr" },
                    { label: L("Spanish (es)"), value: "es" },
                    { label: L("Italian (it)"), value: "it" },
                    { label: L("Dutch (nl)"), value: "nl" },
                    { label: L("Portuguese (pt)"), value: "pt" },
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

            </FormLayout>
          </Card>
        </Layout.AnnotatedSection>
        <Layout.AnnotatedSection
          title={isTurkish ? "Marka dili ve kurallar" : "Brand voice & rules"}
          description={isTurkish ? "Marka adınız, üslubunuz ve kullanılması ya da kaçınılması gereken kelimeler." : "Your brand name, voice and the words to use or avoid."}
        >
          <Card>
            <FormLayout>
                <TextField
                  label={isTurkish ? "Marka adı" : L("Brand name")}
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
                  label={isTurkish ? "Hedef anahtar kelime" : L("Target keyword")}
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

            </FormLayout>
          </Card>
        </Layout.AnnotatedSection>
        <Layout.AnnotatedSection
          title={isTurkish ? "Uzunluk ve yazım" : "Length & formatting"}
          description={isTurkish ? "Başlık ve açıklama uzunlukları, büyük harf kullanımı ve emojiler." : "Title and description lengths, capitalization and emojis."}
        >
          <Card>
            <FormLayout>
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

            </FormLayout>
          </Card>
        </Layout.AnnotatedSection>
        <Layout.AnnotatedSection
          title={isTurkish ? "Şablonlar" : "Templates"}
          description={isTurkish ? "İsteğe bağlı: her başlık ve açıklamanın izleyeceği kalıp." : "Optional: a pattern every title and description follows."}
        >
          <Card>
            <FormLayout>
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

            </FormLayout>
          </Card>
        </Layout.AnnotatedSection>
        <Layout.Section>
          <InlineStack align="space-between" blockAlign="center" gap="200">
            <Text as="p" variant="bodySm" tone="subdued">
              {isTurkish ? "Bu ayarlar mağaza bazında saklanır ve tüm cihazlarda uygulanır." : "These settings are stored per-shop and apply across devices."}
            </Text>
            <Button variant="plain" onClick={resetDefaults}>{isTurkish ? "Varsayılana dön" : "Reset to defaults"}</Button>
          </InlineStack>
        </Layout.Section>
      </Layout>
      </BlockStack>
    </Page>
  );
}

/** ---------------- error boundary ---------------- */
export function ErrorBoundary() {
  const L = useUiText();
  const error = useRouteError();

  if (
    isRouteErrorResponse(error) &&
    error.status === 200 &&
    typeof error.data === "string" &&
    error.data.includes("cdn.shopify.com/shopifycloud/app-bridge.js")
  ) {
    return boundary.error(error);
  }

  let title = L("Something went wrong");
  let message = L("An unexpected error occurred.");

  if (isRouteErrorResponse(error)) {
    title = `Error ${error.status}`;
    message = error.statusText || message;
  } else if (error instanceof Error) {
    message = error.message;
  }

  return (
    <Page title={L("Settings")} fullWidth>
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

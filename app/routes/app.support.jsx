import { useMemo, useState } from "react";
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { Banner, BlockStack, Button, Card, Collapsible, InlineStack, Layout, Page, Select, Text, TextField } from "@shopify/polaris";

const FAQS = [
  { category: "seo-tools", question: "How do I generate SEO metadata?", answer: "Open SEO Tools, select products, images, or blog articles, then choose the generation action for that resource." },
  { category: "seo-tools", question: "Why is a generation button disabled?", answer: "The selected resource type may not support that field, or your Free plan limit may be exhausted. Review the selection and Billing status." },
  { category: "billing", question: "How does the Free plan limit work?", answer: "The Free plan includes 10 AI generations per month. Each product SEO generation or image ALT text uses one. Usage resets monthly, and Billing shows used, remaining, and the current period." },
  { category: "history", question: "Where can I review a generation?", answer: "Open Generation History and choose View on a job. The detail view includes progress, results, errors, and publish actions." },
  { category: "privacy", question: "How is my store data handled?", answer: "Review the in-app Privacy page for the data categories, processing purpose, retention, and deletion request route." },
];

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const supportUrl = String(process.env.SUPPORT_URL || "").trim();
  const supportEmail = String(process.env.SUPPORT_EMAIL || "").trim();
  return { locale: url.searchParams.get("locale") || "en", shop: session.shop, supportUrl: /^https?:\/\//i.test(supportUrl) ? supportUrl : null, supportEmail: supportEmail.includes("@") ? supportEmail : null, context: url.searchParams.get("context") || "", jobId: url.searchParams.get("jobId") || "", errorId: url.searchParams.get("errorId") || "" };
};

export default function Support() {
  const { locale, shop, supportUrl, supportEmail, context, jobId, errorId } = useLoaderData();
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [open, setOpen] = useState(null);
  const [copied, setCopied] = useState(false);
  const filteredFaqs = useMemo(() => FAQS.filter((item) => {
    const matchesCategory = category === "all" || item.category === category;
    return matchesCategory && `${item.question} ${item.answer}`.toLowerCase().includes(query.trim().toLowerCase());
  }), [category, query]);
  const diagnosticText = [`Store: ${shop}`, context ? `Context: ${context}` : null, jobId ? `Job: ${jobId}` : null, errorId ? `Error: ${errorId}` : null].filter(Boolean).join("\n");
  const copyDiagnostics = async () => {
    try { await navigator.clipboard.writeText(diagnosticText); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  };

  return (
    <Page fullWidth title={isTurkish ? "Yardım ve destek" : "Help and support"}>
      <Layout><Layout.Section><BlockStack gap="400">
        {context || jobId || errorId ? <Banner tone="info" title={isTurkish ? "Destek bağlamı hazır" : "Support context is ready"}>{isTurkish ? "Yalnızca güvenli tanılama özeti paylaşılır; erişim token'ları dahil edilmez." : "Only a safe diagnostic summary is shared; access tokens are never included."}</Banner> : null}
        <Card><BlockStack gap="300">
          <Text as="h2" variant="headingMd">{isTurkish ? "Yardım merkezinde ara" : "Search the help center"}</Text>
          <InlineStack gap="300" wrap>
            <TextField label={isTurkish ? "Arama" : "Search"} labelHidden placeholder={isTurkish ? "Sorunuzu yazın" : "Describe your question"} value={query} onChange={setQuery} autoComplete="off" />
            <Select label={isTurkish ? "Kategori" : "Category"} options={[{ label: isTurkish ? "Tümü" : "All topics", value: "all" }, { label: "SEO Tools", value: "seo-tools" }, { label: isTurkish ? "Faturalandırma" : "Billing", value: "billing" }, { label: isTurkish ? "Üretim geçmişi" : "Generation history", value: "history" }, { label: isTurkish ? "Gizlilik" : "Privacy", value: "privacy" }]} value={category} onChange={setCategory} />
          </InlineStack>
          {filteredFaqs.length ? filteredFaqs.map((item, index) => <BlockStack key={item.question} gap="200"><Button variant="plain" textAlign="left" onClick={() => setOpen(open === index ? null : index)}>{item.question}</Button><Collapsible open={open === index} id={`faq-${index}`} transition>{item.answer}</Collapsible></BlockStack>) : <Text tone="subdued">{isTurkish ? "Eşleşen yardım içeriği bulunamadı." : "No matching help articles found."}</Text>}
        </BlockStack></Card>
        <Card><BlockStack gap="300">
          <Text as="h2" variant="headingMd">{isTurkish ? "Destek talebi" : "Contact support"}</Text>
          <Text as="p" tone="subdued">{isTurkish ? "Sorununuzu ve tanılama özetini paylaşın. Yanıt beklentisi: 1 iş günü." : "Describe the issue and include the diagnostic summary. Expected response: 1 business day."}</Text>
          {supportUrl ? <Button url={supportUrl} external variant="primary">{isTurkish ? "Destek portalını aç" : "Open support portal"}</Button> : null}
          {supportEmail ? <Button url={`mailto:${supportEmail}`}>{isTurkish ? "E-posta gönder" : "Send email"}</Button> : null}
          {!supportUrl && !supportEmail ? <Banner tone="warning">{isTurkish ? "Destek kanalı henüz yapılandırılmamış. Tanılama özetini kopyalayıp mağaza yöneticinizle paylaşın." : "A support channel is not configured yet. Copy the diagnostic summary and share it with your store administrator."}</Banner> : null}
          <Button onClick={copyDiagnostics}>{copied ? (isTurkish ? "Kopyalandı" : "Copied") : (isTurkish ? "Tanılama özetini kopyala" : "Copy diagnostic summary")}</Button>
          <Text as="p" variant="bodySm" tone="subdued">{diagnosticText}</Text>
        </BlockStack></Card>
        <Card><BlockStack gap="200">
          <Text as="h2" variant="headingMd">{isTurkish ? "Uygulama ve yasal bilgiler" : "App and legal information"}</Text>
          <InlineStack gap="400" wrap>
            <Button variant="plain" url="/app/additional">{isTurkish ? "Uygulama bilgileri" : "App information"}</Button>
            <Button variant="plain" url="/app/privacy">{isTurkish ? "Gizlilik politikası" : "Privacy policy"}</Button>
            <Button variant="plain" url="/app/terms">{isTurkish ? "Kullanım şartları" : "Terms of service"}</Button>
          </InlineStack>
        </BlockStack></Card>
      </BlockStack></Layout.Section></Layout>
    </Page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);

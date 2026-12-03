import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import { BlockStack, Button, Card, Layout, Link, Page, Text } from "@shopify/polaris";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const locale = new URL(request.url).searchParams.get("locale") || "en";
  return { locale, shop: session.shop };
};

export default function AdditionalPage() {
  const { locale, shop } = useLoaderData();
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  return (
    <Page fullWidth title={isTurkish ? "Uygulama bilgileri" : "App information"}>
      <Layout><Layout.Section><BlockStack gap="400">
        <Card><BlockStack gap="300"><Text as="h2" variant="headingMd">{isTurkish ? "AI SEO Assistant hakkında" : "About AI SEO Assistant"}</Text><Text as="p">{isTurkish ? "Bu uygulama Shopify kataloğunuzdaki ürün, görsel ve blog içerikleri için AI destekli SEO üretimi ve güvenli yayınlama iş akışı sağlar." : "This app provides AI-assisted SEO generation and a review-first publishing workflow for products, images, and blog content in your Shopify catalog."}</Text><Text as="p" tone="subdued">{isTurkish ? `Bağlı mağaza: ${shop}` : `Connected store: ${shop}`}</Text></BlockStack></Card>
        <Card><BlockStack gap="300"><Text as="h2" variant="headingMd">{isTurkish ? "Entegrasyon rehberi" : "Integration guide"}</Text><Text as="p">{isTurkish ? "Uygulama Shopify Admin içinde gömülü çalışır; mağaza yetkilendirmesi, App Bridge navigasyonu ve Shopify API izinleri üzerinden yönetilir." : "The app runs embedded in Shopify Admin; store authorization, App Bridge navigation, and Shopify API permissions manage the integration."}</Text><Link url="https://shopify.dev/docs/apps/tools/app-bridge" external>{isTurkish ? "App Bridge dokümantasyonunu aç" : "Open App Bridge documentation"}</Link><Link url="https://shopify.dev/docs/apps" external>{isTurkish ? "Shopify uygulama dokümantasyonunu aç" : "Open Shopify app documentation"}</Link></BlockStack></Card>
        <Card><BlockStack gap="200"><Text as="h2" variant="headingMd">{isTurkish ? "Yardım" : "Get help"}</Text><Text as="p" tone="subdued">{isTurkish ? "Kurulum, üretim veya entegrasyon sorularınız için yardım merkezine ulaşın." : "Visit the help center for setup, generation, or integration questions."}</Text><Button variant="primary" url="/app/support">{isTurkish ? "Yardım ve desteği aç" : "Open help and support"}</Button></BlockStack></Card>
      </BlockStack></Layout.Section></Layout>
    </Page>
  );
}

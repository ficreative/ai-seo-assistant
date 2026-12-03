import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { BlockStack, Button, Card, Layout, Link, List, Page, Text } from "@shopify/polaris";

export const loader = async ({ request }) => {
  await authenticate.admin(request);
  const url = new URL(request.url);
  const termsUrl = String(process.env.TERMS_URL || "").trim();
  return { locale: url.searchParams.get("locale") || "en", termsUrl: /^https?:\/\//i.test(termsUrl) ? termsUrl : null };
};

export default function Terms() {
  const { locale, termsUrl } = useLoaderData();
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  return (
    <Page fullWidth title={isTurkish ? "Kullanım şartları" : "Terms of use"}>
      <Layout><Layout.Section><BlockStack gap="400">
        <Card><BlockStack gap="300">
          <Text as="h2" variant="headingLg">{isTurkish ? "Hizmet kapsamı" : "Service scope"}</Text>
          <Text as="p" tone="subdued">{isTurkish ? "Sürüm 1.0 · Son güncelleme: 6 Ekim 2026" : "Version 1.0 · Last updated: October 6, 2026"}</Text>
          <Text as="p">{isTurkish ? "AI SEO Assistant, Shopify mağaza içeriğiniz için taslak SEO başlıkları, açıklamaları ve ALT metinleri üretir. Üretimler yayınlanmadan önce mağaza yöneticisi tarafından incelenmelidir." : "AI SEO Assistant generates draft SEO titles, descriptions, and ALT text for your Shopify content. A store administrator must review generations before publishing."}</Text>
          <Text as="h3" variant="headingMd">{isTurkish ? "Kullanıcı sorumluluğu" : "Your responsibility"}</Text>
          <List><List.Item>{isTurkish ? "Üretilen içeriğin doğruluğunu ve marka uygunluğunu kontrol edin." : "Review generated content for accuracy and brand fit."}</List.Item><List.Item>{isTurkish ? "Yayınlamadan önce telif, ürün iddiaları ve yasal gereklilikleri doğrulayın." : "Verify copyright, product claims, and legal requirements before publishing."}</List.Item><List.Item>{isTurkish ? "Uygulamayı yalnızca yetkili mağaza yöneticileri kullanmalıdır." : "Only authorized store administrators should use the app."}</List.Item></List>
        </BlockStack></Card>
        <Card><BlockStack gap="300">
          <Text as="h2" variant="headingMd">{isTurkish ? "Plan, ödeme ve iptal" : "Plans, billing, and cancellation"}</Text>
          <Text as="p">{isTurkish ? "Free ve Pro planlarının limitleri, fiyatları ve yenileme bilgileri Billing sayfasında gösterilir. Ücretli abonelikler Shopify üzerinden yönetilir; iptal ve plan değişikliği Shopify ödeme sayfasından yapılır." : "Limits, prices, and renewal information for Free and Pro plans are shown on Billing. Paid subscriptions are managed through Shopify; cancellation and plan changes happen on Shopify's billing page."}</Text>
          <Text as="p" tone="subdued">{isTurkish ? "İade ve ödeme koşulları Shopify'ın ödeme şartlarına ve mağaza hesabınızın sözleşmesine tabidir." : "Refund and payment terms are subject to Shopify's billing terms and your store account agreement."}</Text>
          <Button url="/app/billing">{isTurkish ? "Billing sayfasını aç" : "Open Billing"}</Button>
        </BlockStack></Card>
        <Card><BlockStack gap="200"><Text as="h2" variant="headingMd">{isTurkish ? "Tam belge" : "Full terms"}</Text>{termsUrl ? <Link url={termsUrl} external>{isTurkish ? "Güncel şartlar belgesini aç" : "Open the current terms"}</Link> : <Text tone="subdued">{isTurkish ? "Harici şartlar bağlantısı yapılandırılmamış; yukarıdaki uygulama içi özet geçerlidir." : "An external terms link is not configured; the in-app summary above is available."}</Text>}</BlockStack></Card>
      </BlockStack></Layout.Section></Layout>
    </Page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);

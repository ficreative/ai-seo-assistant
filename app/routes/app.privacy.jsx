import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { Banner, BlockStack, Button, Card, Layout, Link, List, Page, Text } from "@shopify/polaris";

export const loader = async ({ request }) => {
  await authenticate.admin(request);
  const url = new URL(request.url);
  const privacyUrl = String(process.env.PRIVACY_URL || "").trim();
  return { locale: url.searchParams.get("locale") || "en", privacyUrl: /^https?:\/\//i.test(privacyUrl) ? privacyUrl : null };
};

export default function Privacy() {
  const { locale, privacyUrl } = useLoaderData();
  const isTurkish = String(locale).toLowerCase().startsWith("tr");
  return (
    <Page fullWidth title={isTurkish ? "Gizlilik" : "Privacy"}>
      <Layout><Layout.Section><BlockStack gap="400">
        <Card><BlockStack gap="300">
          <Text as="h2" variant="headingLg">{isTurkish ? "Gizlilik özeti" : "Privacy summary"}</Text>
          <Text as="p" tone="subdued">{isTurkish ? "Son güncelleme: 6 Ekim 2026 · Sürüm 1.0" : "Last updated: October 6, 2026 · Version 1.0"}</Text>
          <Text as="p">{isTurkish ? "AI SEO Assistant, mağazanızdaki SEO üretimlerini çalıştırmak için yalnızca gerekli Shopify katalog ve üretim verilerini işler." : "AI SEO Assistant processes only the Shopify catalog and generation data needed to run SEO generation for your store."}</Text>
          <Text as="h3" variant="headingMd">{isTurkish ? "İçerik özeti" : "Contents"}</Text>
          <List><List.Item>{isTurkish ? "İşlenen veri türleri ve amaçları" : "Data categories and purposes"}</List.Item><List.Item>{isTurkish ? "Saklama ve silme" : "Retention and deletion"}</List.Item><List.Item>{isTurkish ? "İzinler ve Shopify yaşam döngüsü" : "Permissions and Shopify lifecycle"}</List.Item><List.Item>{isTurkish ? "Erişim ve destek talebi" : "Access and support requests"}</List.Item></List>
        </BlockStack></Card>
        <Card><BlockStack gap="300">
          <Text as="h2" variant="headingMd">{isTurkish ? "İşlenen veriler" : "Data we process"}</Text>
          <List><List.Item>{isTurkish ? "Ürün, görsel ve blog başlığı gibi katalog alanları: SEO önerisi üretmek için." : "Catalog fields such as product, image, and blog titles: to generate SEO suggestions."}</List.Item><List.Item>{isTurkish ? "Üretim sonuçları, durumları ve hata kimlikleri: geçmiş ve hata ayıklama için." : "Generation results, statuses, and error identifiers: for history and troubleshooting."}</List.Item><List.Item>{isTurkish ? "Mağaza kimliği ve plan kullanımı: yetkilendirme ve limitleri uygulamak için." : "Store identity and plan usage: to authorize access and enforce limits."}</List.Item></List>
          <Text as="p" tone="subdued">{isTurkish ? "Erişim token'ları, API anahtarları ve müşteri ödeme bilgileri arayüzde gösterilmez veya tanılama raporlarına eklenmez." : "Access tokens, API keys, and customer payment details are not shown in the UI or included in diagnostic reports."}</Text>
        </BlockStack></Card>
        <Card><BlockStack gap="300">
          <Text as="h2" variant="headingMd">{isTurkish ? "Saklama, izinler ve silme" : "Retention, permissions, and deletion"}</Text>
          <Text as="p">{isTurkish ? "Üretim geçmişi mağaza hesabınızla ilişkilendirilir ve uygulama kaldırıldığında Shopify uninstall yaşam döngüsü üzerinden silme sürecine girer. Veri erişimi yalnızca gerekli Shopify izinleriyle sınırlandırılır." : "Generation history is associated with your store and enters deletion through the Shopify uninstall lifecycle when the app is removed. Access is limited to the Shopify permissions required for the feature."}</Text>
          <Banner tone="info" title={isTurkish ? "Veri talebi göndermek" : "Submit a data request"}>{isTurkish ? "Erişim, düzeltme veya silme talebiniz için Support sayfasındaki kanalı mağaza yöneticinizle kullanın." : "For access, correction, or deletion requests, use the channel on the Support page with your store administrator."}</Banner>
          <InlineActions isTurkish={isTurkish} privacyUrl={privacyUrl} />
        </BlockStack></Card>
      </BlockStack></Layout.Section></Layout>
    </Page>
  );
}

function InlineActions({ isTurkish, privacyUrl }) {
  return <BlockStack gap="200"><Button url="/app/support">{isTurkish ? "Desteğe git" : "Open support"}</Button>{privacyUrl ? <Link url={privacyUrl} external>{isTurkish ? "Tam gizlilik belgesini aç" : "Open the full privacy policy"}</Link> : null}</BlockStack>;
}

export const headers = (headersArgs) => boundary.headers(headersArgs);

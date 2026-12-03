import { useEffect } from "react";
import { useFetcher, useLocation, useNavigate } from "react-router";
import { Badge, Banner, BlockStack, Box, Button, Card, Divider, InlineStack, Text } from "@shopify/polaris";

/**
 * First-run "quick win": shows the weakest products and generates AI suggestions for them in one click.
 * Nothing is written to Shopify here — the merchant reviews and applies on the job detail page.
 */
export function QuickWinCard({ quickWin, isTurkish }) {
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const location = useLocation();
  const products = quickWin?.products || [];
  const starting = fetcher.state !== "idle";
  const error = fetcher.data?.ok === false ? fetcher.data.error : null;

  useEffect(() => {
    const jobId = fetcher.data?.ok ? fetcher.data.jobId : null;
    if (jobId) navigate(`/app/generation-history/${encodeURIComponent(jobId)}${location.search || ""}`);
  }, [fetcher.data, navigate, location.search]);

  if (!products.length) return null;

  const start = () => {
    const form = new FormData();
    form.set("_action", "start_quick_win");
    form.set("productIds", JSON.stringify(products.map((product) => product.id)));
    fetcher.submit(form, { method: "post" });
  };

  const count = products.length;
  const usageNote = quickWin.isPro
    ? null
    : isTurkish
      ? `Ücretsiz planınızdaki aylık ${quickWin.freeLimit} üretim hakkınızdan ${count} tanesini kullanır.`
      : `Uses ${count} of your ${quickWin.freeLimit} free product generations this month.`;

  return (
    <Card>
      <BlockStack gap="400">
        <BlockStack gap="100">
          <InlineStack gap="200" blockAlign="center">
            <Text as="h2" variant="headingLg">{isTurkish ? "İlk iyileştirmenizi 1 dakikada görün" : "See your first improvement in a minute"}</Text>
            <Badge tone="info">{isTurkish ? "Hızlı başlangıç" : "Quick start"}</Badge>
          </InlineStack>
          <Text as="p" tone="subdued">
            {isTurkish
              ? `SEO skoru en düşük ${count} ürününüz için yapay zekâ meta başlık ve açıklama önerileri hazırlasın. Siz onaylamadan mağazanızda hiçbir şey değişmez.`
              : `Let AI draft a meta title and description for your ${count} lowest-scoring products. Nothing changes in your store until you approve it.`}
          </Text>
        </BlockStack>
        <BlockStack gap="300">
          {products.map((product, index) => (
            <BlockStack key={product.id} gap="200">
              {index > 0 ? <Divider /> : null}
              <InlineStack align="space-between" blockAlign="start" gap="300" wrap={false}>
                <BlockStack gap="100">
                  <Text as="p" fontWeight="semibold">{product.title}</Text>
                  <Text as="p" variant="bodySm" tone={product.metaTitle ? undefined : "critical"}>
                    {isTurkish ? "Meta başlık: " : "Meta title: "}
                    {product.metaTitle || (isTurkish ? "eksik" : "missing")}
                  </Text>
                  <Text as="p" variant="bodySm" tone={product.metaDescription ? "subdued" : "critical"} truncate>
                    {isTurkish ? "Meta açıklama: " : "Meta description: "}
                    {product.metaDescription || (isTurkish ? "eksik" : "missing")}
                  </Text>
                </BlockStack>
                <Box minWidth="72px">
                  <Badge tone={product.score < 60 ? "critical" : "warning"}>{`${product.score}/100`}</Badge>
                </Box>
              </InlineStack>
            </BlockStack>
          ))}
        </BlockStack>
        {error ? <Banner tone="critical">{error}</Banner> : null}
        <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
          <Text as="p" variant="bodySm" tone="subdued">{usageNote}</Text>
          <Button variant="primary" onClick={start} loading={starting}>
            {isTurkish ? `${count} ürün için öneri oluştur` : `Generate suggestions for ${count} products`}
          </Button>
        </InlineStack>
      </BlockStack>
    </Card>
  );
}

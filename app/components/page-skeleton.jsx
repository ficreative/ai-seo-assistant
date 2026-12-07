import { useEffect, useState } from "react";
import { BlockStack, Card, InlineGrid, Layout, SkeletonBodyText, SkeletonDisplayText, SkeletonPage } from "@shopify/polaris";

/**
 * Placeholder shown while another app page loads, so the merchant sees the page take shape
 * instead of a frozen screen. Appears only after a short delay to avoid flashing on fast loads.
 */
export function PageSkeleton({ title, delayMs = 250 }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);
  if (!visible) return null;
  return (
    <SkeletonPage title={title} primaryAction>
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            <InlineGrid columns={{ xs: 1, md: 3 }} gap="400">
              {[0, 1, 2].map((key) => (
                <Card key={key}><BlockStack gap="200"><SkeletonDisplayText size="small" /><SkeletonBodyText lines={2} /></BlockStack></Card>
              ))}
            </InlineGrid>
            <Card><SkeletonBodyText lines={8} /></Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </SkeletonPage>
  );
}

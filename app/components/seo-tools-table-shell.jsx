import { BlockStack, Box, Card, Divider } from "@shopify/polaris";

/** Shared Polaris surface for every SEO Tools resource table. */
export function SeoToolsTableShell({ children, footer = null }) {
  return (
    <Card padding="0">
      <BlockStack gap="0">
        <Box overflowX="auto">{children}</Box>
        {footer ? (
          <>
            <Divider />
            <Box padding="300">{footer}</Box>
          </>
        ) : null}
      </BlockStack>
    </Card>
  );
}

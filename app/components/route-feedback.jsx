import { Banner, BlockStack, Button, Card, Spinner, Text } from "@shopify/polaris";
import { createTranslator } from "../i18n.js";

export function LoadingState({ locale = "en", label }) {
  const t = createTranslator(locale);
  const resolvedLabel = label || t("loading");
  return (
    <Card>
      <BlockStack gap="300" inlineAlign="center">
        <Spinner accessibilityLabel={resolvedLabel} size="small" />
        <Text as="p" tone="subdued">{resolvedLabel}</Text>
      </BlockStack>
    </Card>
  );
}

export function EmptyState({ title, description, primaryAction, secondaryAction }) {
  return (
    <Card>
      <BlockStack gap="300">
        <Text as="h2" variant="headingMd">{title}</Text>
        <Text as="p" tone="subdued">{description}</Text>
        <BlockStack gap="200" inlineAlign="start">
          {primaryAction ? <Button variant="primary" {...primaryAction} /> : null}
          {secondaryAction ? <Button {...secondaryAction} /> : null}
        </BlockStack>
      </BlockStack>
    </Card>
  );
}

export function ErrorState({ locale = "en", title = "Something went wrong", message = "Please try again.", retryAction, helpAction }) {
  const t = createTranslator(locale);
  return (
    <Banner tone="critical" title={title}>
      <BlockStack gap="200">
        <Text as="p">{message}</Text>
        <BlockStack gap="200" inlineAlign="start">
          {retryAction ? <Button {...retryAction} content={retryAction.content || t("tryAgain")} /> : null}
          {helpAction ? <Button variant="plain" {...helpAction} content={helpAction.content || t("openSupport")} /> : null}
        </BlockStack>
      </BlockStack>
    </Banner>
  );
}

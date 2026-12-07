// Collections and online store pages with their SEO meta tags (global.title_tag / description_tag).
// Shared by the Collections & pages screen, the SEO audit and automatic mode.

const SEO_FIELDS = `
  titleTag: metafield(namespace: "global", key: "title_tag") { value }
  descriptionTag: metafield(namespace: "global", key: "description_tag") { value }
`;

/**
 * kind: "collections" | "pages"
 * options: limit (max items), query (Shopify search query), sortKey ("TITLE" | "UPDATED_AT").
 */
export async function fetchContentItems(admin, kind, { limit = 250, query = "", sortKey = "TITLE" } = {}) {
  const field = kind === "pages" ? "pages" : "collections";
  const extra = kind === "pages" ? "handle updatedAt isPublished" : "handle updatedAt image { url altText } ruleSet { appliedDisjunctively }";
  const items = [];
  let cursor = null;
  while (items.length < limit) {
    const response = await admin.graphql(`#graphql
      query ContentSeoList($first: Int!, $after: String, $query: String) {
        ${field}(first: $first, after: $after, query: $query, sortKey: ${sortKey === "UPDATED_AT" ? "UPDATED_AT" : "TITLE"}) {
          nodes { id title ${extra} ${SEO_FIELDS} }
          pageInfo { hasNextPage endCursor }
        }
      }`, { variables: { first: Math.min(50, limit - items.length), after: cursor, query: query || null } });
    const json = await response.json();
    if (json?.errors?.length) throw new Error(String(json.errors[0]?.message || "GraphQL error"));
    const connection = json?.data?.[field];
    for (const node of connection?.nodes || []) {
      items.push({
        id: node.id,
        title: node.title || "",
        handle: node.handle || "",
        updatedAt: node.updatedAt || null,
        image: node.image?.url || null,
        // Pages: published or hidden. Collections: smart (rule-based) or manual.
        published: kind === "pages" ? Boolean(node.isPublished) : null,
        smart: kind === "pages" ? null : Boolean(node.ruleSet),
        metaTitle: String(node.titleTag?.value || "").trim(),
        metaDescription: String(node.descriptionTag?.value || "").trim(),
      });
    }
    if (!connection?.pageInfo?.hasNextPage) return { items, truncated: false };
    cursor = connection.pageInfo.endCursor;
  }
  return { items, truncated: true };
}

import { useEffect, useMemo, useState } from "react";
import { ContentSeoPanel } from "./content-seo-panel.jsx";
import { ScoreBadge } from "./score-badge.jsx";
import {
  Badge,
  Banner,
  Button,
  BlockStack,
  Box,
  ButtonGroup,
  Card,
  Checkbox,
  Divider,
  ChoiceList,
  EmptySearchResult,
  IndexFilters,
  IndexFiltersMode,
  IndexTable,
  InlineStack,
  Modal,
  ProgressBar,
  Text,
  TextField,
  Thumbnail,
  useSetIndexFiltersMode,
} from "@shopify/polaris";
import { BlogIcon, ImageIcon } from "@shopify/polaris-icons";
import { auditCatalog } from "../seo-audit.js";
import { Col, EmptyCell, MetaCell, NameCell, StatusCell, seoTableHeadings } from "./seo-table.jsx";

const ALT_QUALITY_TR = { good: "İyi", review: "İncelenmeli", missing: "Eksik" };

// IndexTable reports selection as (type, isSelecting, selection). Turn that into the next list of
// selected ids, keeping ids that are selected on other pages.
export function nextSelection(current, visibleIds, selectionType, isSelecting, selection) {
  const set = new Set((current || []).map(String));
  const apply = (ids) => ids.forEach((id) => (isSelecting ? set.add(String(id)) : set.delete(String(id))));
  if (selectionType === "all" || selectionType === "page") apply(visibleIds);
  else if (selectionType === "single") apply([selection]);
  else if (Array.isArray(selection)) {
    const [start, end] = selection;
    apply(visibleIds.slice(Math.min(start, end), Math.max(start, end) + 1));
  }
  return [...set];
}

// ALT quality as a score, so the Score column means the same thing in every tab.
const ALT_SCORE = { good: 100, review: 60, missing: 0 };

export function SeoToolsWorkspace({
  data, isTurkish, selectedTab, tabs, setTabById, products, filteredProducts,
  seoAuditById, selectedProductIds, onProductSelectionChange, selectedImageIds,
  onImageSelectionChange, filteredImageRows, selectedArticleIds,
  onArticleSelectionChange, pagedBlogArticles, productsGenModalOpen,
  setProductsGenModalOpen, imageGenModalOpen, setImageGenModalOpen,
  blogGenModalOpen, setBlogGenModalOpen, genTitle, setGenTitle,
  genDescription, setGenDescription, blogGenTitle, setBlogGenTitle,
  blogGenDescription, setBlogGenDescription, startGeneration,
  startImageGeneration, startBlogGeneration, generationLoading,
  generationJob, onGenerationHistory, isPro, freeRemaining,
  queryValue, onQueryChange, statusTab, onStatusChange, scoreBand, onScoreBandChange,
  productSort, onProductSortChange, metaFilter, onMetaFilterChange, blogMetaFilter, onBlogMetaFilterChange,
  imageQueryValue, onImageQueryChange, imageAltTab, onImageAltTabChange,
  blogQueryValue, onBlogQueryChange, blogStatusTab, onBlogStatusChange,
  onClearFilters, onClearImageFilters, onClearBlogFilters,
  productsPageInfo, productsPage, productsPageSize, productsTotalCount,
  onProductsNext, onProductsPrev,
  blogPage, blogTotalPages, filteredBlogArticles, onBlogNext, onBlogPrev,
  productPreview, setProductPreview,
  imagePreviewRow, isImagePreviewOpen, onImagePreview, onCloseImagePreview,
  imageAltDraft, setImageAltDraft, onSaveImageAlt, imageSaveLoading,
}) {
  const tr = isTurkish;
  const [imagePage, setImagePage] = useState(1);
  const [contentQuery, setContentQuery] = useState("");
  const [contentMissing, setContentMissing] = useState("all");
  const imagePageSize = 25;
  const imageTotalPages = Math.max(1, Math.ceil(filteredImageRows.length / imagePageSize));
  const visibleImageRows = filteredImageRows.slice((imagePage - 1) * imagePageSize, imagePage * imagePageSize);
  useEffect(() => { setImagePage(1); }, [imageQueryValue, imageAltTab]);
  useEffect(() => { setContentQuery(""); setContentMissing("all"); }, [selectedTab]);

  const isContentTab = selectedTab === "collections" || selectedTab === "pages";
  const selectedIndex = Math.max(0, tabs.findIndex((tab) => tab.id === selectedTab));
  const filterTabs = tabs.map((tab, index) => ({
    id: tab.id,
    content: tab.content,
    badge: tab.count === null || tab.count === undefined ? undefined : String(tab.count),
    onAction: () => setTabById(tab.id),
    isLocked: true,
    index,
  }));
  const selectedImages = filteredImageRows.filter((row) => selectedImageIds.includes(String(row.mediaId)));

  // ---- Search, filters and sort for the open tab ----
  const query = selectedTab === "products" ? queryValue : selectedTab === "images" ? imageQueryValue : selectedTab === "articles" ? blogQueryValue : contentQuery;
  const setQuery = selectedTab === "products" ? onQueryChange : selectedTab === "images" ? onImageQueryChange : selectedTab === "articles" ? onBlogQueryChange : setContentQuery;
  const single = (title, choices, value, onChange) => (
    <ChoiceList title={title} titleHidden choices={choices} selected={[value]} onChange={(next) => onChange(next[0])} />
  );
  const statusChoices = [{ label: tr ? "Aktif" : "Active", value: "active" }, { label: tr ? "Taslak" : "Draft", value: "draft" }, { label: tr ? "Arşivlendi" : "Archived", value: "archived" }];
  const scoreChoices = [{ label: tr ? "Kritik (0–59)" : "Critical (0–59)", value: "critical" }, { label: tr ? "İyileştirilmeli (60–84)" : "Needs work (60–84)", value: "needs_work" }, { label: tr ? "İyi (85–100)" : "Good (85–100)", value: "good" }];
  const altChoices = [{ label: tr ? "ALT eksik" : "ALT missing", value: "empty" }, { label: tr ? "ALT dolu" : "ALT filled", value: "filled" }];
  const blogChoices = [{ label: tr ? "Yayınlandı" : "Published", value: "published" }, { label: tr ? "Taslak" : "Draft", value: "unpublished" }];
  // Meta tag state as stored by the route: "filled", "partial", "empty" (comma list).
  const metaChoices = [{ label: tr ? "Meta etiketi eksik" : "Missing meta tags", value: "partial,empty" }, { label: tr ? "Tamamlanmış" : "Complete", value: "filled" }];
  const missingChoices = [{ label: tr ? "Meta etiketi eksik" : "Missing meta tags", value: "missing" }, { label: tr ? "Tamamlanmış" : "Complete", value: "complete" }];
  const labelOf = (choices, value) => choices.find((choice) => choice.value === value)?.label || value;

  const filterSpec = selectedTab === "products" ? [
    { key: "status", label: tr ? "Durum" : "Status", value: statusTab, empty: "all", set: onStatusChange, choices: statusChoices },
    { key: "score", label: tr ? "SEO skoru" : "SEO score", value: scoreBand, empty: "", set: onScoreBandChange, choices: scoreChoices },
    { key: "meta", label: tr ? "Meta etiketleri" : "Meta tags", value: metaFilter || "", empty: "", set: onMetaFilterChange, choices: metaChoices },
  ] : selectedTab === "images" ? [
    { key: "alt", label: tr ? "ALT durumu" : "ALT status", value: imageAltTab, empty: "all", set: onImageAltTabChange, choices: altChoices },
  ] : selectedTab === "articles" ? [
    { key: "published", label: tr ? "Yayın durumu" : "Publication", value: blogStatusTab, empty: "all", set: onBlogStatusChange, choices: blogChoices },
    { key: "meta", label: tr ? "Meta etiketleri" : "Meta tags", value: blogMetaFilter || "", empty: "", set: onBlogMetaFilterChange, choices: metaChoices },
  ] : [
    { key: "meta", label: tr ? "Meta etiketleri" : "Meta tags", value: contentMissing, empty: "all", set: setContentMissing, choices: missingChoices },
  ];
  const filters = filterSpec.map((spec) => ({ key: spec.key, label: spec.label, pinned: true, filter: single(spec.label, spec.choices, spec.value, spec.set) }));
  const appliedFilters = filterSpec
    .filter((spec) => spec.value && spec.value !== spec.empty)
    .map((spec) => ({ key: spec.key, label: `${spec.label}: ${labelOf(spec.choices, spec.value)}`, onRemove: () => spec.set(spec.empty) }));
  const clearAll = () => {
    if (selectedTab === "products") onClearFilters();
    else if (selectedTab === "images") onClearImageFilters();
    else if (selectedTab === "articles") onClearBlogFilters();
    else { setContentQuery(""); setContentMissing("all"); }
  };
  const sortOptions = selectedTab === "products" ? [
    { label: tr ? "Son güncellenen" : "Last updated", value: "updated desc", directionLabel: tr ? "Yeniden eskiye" : "Newest first" },
    { label: tr ? "Ürün adı" : "Product name", value: "title asc", directionLabel: "A–Z" },
    { label: tr ? "SEO skoru" : "SEO score", value: "score desc", directionLabel: tr ? "Yüksekten düşüğe" : "Highest first" },
    { label: tr ? "Eksik alanlar" : "Missing fields", value: "missing desc", directionLabel: tr ? "Önce eksikler" : "Missing first" },
  ] : undefined;

  // Quick views: one click sets the filters for a common task. A view is active when the
  // filters are exactly its own (everything else at the default).
  const onlyThese = (wanted) => !query && filterSpec.every((spec) => (spec.key in wanted ? spec.value === wanted[spec.key] : (!spec.value || spec.value === spec.empty)));
  const viewFor = (id, label, wanted) => ({
    id,
    label,
    active: onlyThese(wanted),
    apply: () => {
      if (query) setQuery("");
      filterSpec.forEach((spec) => {
        const next = spec.key in wanted ? wanted[spec.key] : spec.empty;
        if ((spec.value || spec.empty) !== next) spec.set(next);
      });
    },
  });
  const quickViews = (selectedTab === "products" ? [
    viewFor("all", tr ? "Tümü" : "All", {}),
    viewFor("missing", tr ? "Meta etiketi eksik" : "Missing meta tags", { meta: "partial,empty" }),
    viewFor("low", tr ? "Skoru düşük" : "Low score", { score: "critical" }),
    viewFor("drafts", tr ? "Taslak ürünler" : "Draft products", { status: "draft" }),
  ] : selectedTab === "images" ? [
    viewFor("all", tr ? "Tümü" : "All", {}),
    viewFor("missing", tr ? "ALT eksik" : "Missing ALT", { alt: "empty" }),
  ] : selectedTab === "articles" ? [
    viewFor("all", tr ? "Tümü" : "All", {}),
    viewFor("missing", tr ? "Meta etiketi eksik" : "Missing meta tags", { meta: "partial,empty" }),
    viewFor("drafts", tr ? "Taslak yazılar" : "Draft articles", { published: "unpublished" }),
  ] : [
    viewFor("all", tr ? "Tümü" : "All", {}),
    viewFor("missing", tr ? "Meta etiketi eksik" : "Missing meta tags", { meta: "missing" }),
  ]);

  const { mode, setMode } = useSetIndexFiltersMode(query || appliedFilters.length ? IndexFiltersMode.Filtering : IndexFiltersMode.Default);

  const emptyState = (title) => <EmptySearchResult title={title} description={tr ? "Aramayı veya filtreleri değiştirmeyi deneyin." : "Try changing the search or filters."} withIllustration />;
  const resourceName = (singular, plural) => ({ singular, plural });
  const pageLabel = (page, total) => `${page} / ${Math.max(1, total)}`;

  // ---- Tables (same five columns and widths in every tab, see seo-table.jsx) ----
  const productStatus = (raw) => {
    const status = String(raw || "").toUpperCase();
    if (status === "ACTIVE") return { tone: "success", label: tr ? "Aktif" : "Active" };
    if (status === "DRAFT") return { tone: "info", label: tr ? "Taslak" : "Draft" };
    if (status === "ARCHIVED") return { tone: undefined, label: tr ? "Arşivlendi" : "Archived" };
    return { tone: undefined, label: "" };
  };
  const articleScores = useMemo(() => {
    const articles = data.blogArticles || [];
    const { rows } = auditCatalog(articles.map((article) => ({
      id: String(article.id),
      title: article.title,
      seo: { title: article.seo?.title || article.metaTitle, description: article.seo?.description || article.metaDescription },
      media: { nodes: [] },
    })));
    return new Map(rows.map((row) => [row.id, row.score]));
  }, [data.blogArticles]);

  const productIds = filteredProducts.map((product) => String(product.id));
  const productsTable = (
    <IndexTable
      resourceName={tr ? resourceName("ürün", "ürün") : resourceName("product", "products")}
      itemCount={filteredProducts.length}
      selectedItemsCount={productIds.filter((id) => selectedProductIds.includes(id)).length}
      onSelectionChange={(type, isSelecting, selection) => onProductSelectionChange(nextSelection(selectedProductIds, productIds, type, isSelecting, selection))}
      promotedBulkActions={[{ content: `${tr ? "SEO üret" : "Generate SEO"} (${selectedProductIds.length})`, onAction: () => setProductsGenModalOpen(true) }]}
      headings={seoTableHeadings(tr)}
      emptyState={emptyState(tr ? "Ürün bulunamadı" : "No products found")}
      pagination={productsPageInfo ? {
        hasPrevious: Boolean(productsPageInfo.hasPreviousPage),
        hasNext: Boolean(productsPageInfo.hasNextPage),
        onPrevious: onProductsPrev,
        onNext: onProductsNext,
        label: pageLabel(productsPage, Math.ceil(productsTotalCount / Math.max(1, productsPageSize))),
      } : undefined}
    >
      {filteredProducts.map((product, index) => {
        const id = String(product.id);
        return (
          <IndexTable.Row id={id} key={id} position={index} selected={selectedProductIds.includes(id)}>
            <IndexTable.Cell><NameCell image={product.featuredImage?.url || ImageIcon} title={product.title} /></IndexTable.Cell>
            <IndexTable.Cell><StatusCell {...productStatus(product.status)} /></IndexTable.Cell>
            <IndexTable.Cell><Col index={2}><ScoreBadge score={seoAuditById.get(id)?.score} /></Col></IndexTable.Cell>
            <IndexTable.Cell><MetaCell index={3} value={product.seo?.title} max={60} tr={tr} /></IndexTable.Cell>
            <IndexTable.Cell><MetaCell index={4} value={product.seo?.description} max={160} tr={tr} /></IndexTable.Cell>
          </IndexTable.Row>
        );
      })}
    </IndexTable>
  );

  const imageIds = visibleImageRows.map((row) => String(row.mediaId));
  const imagesTable = (
    <IndexTable
      resourceName={tr ? resourceName("görsel", "görsel") : resourceName("image", "images")}
      itemCount={visibleImageRows.length}
      selectedItemsCount={imageIds.filter((id) => selectedImageIds.includes(id)).length}
      onSelectionChange={(type, isSelecting, selection) => onImageSelectionChange(nextSelection(selectedImageIds, imageIds, type, isSelecting, selection))}
      promotedBulkActions={[{ content: `${tr ? "ALT metni üret" : "Generate ALT text"} (${selectedImageIds.length})`, onAction: () => setImageGenModalOpen(true) }]}
      bulkActions={selectedImages.length === 1 ? [{ content: tr ? "ALT metnini elle düzenle" : "Edit ALT text manually", onAction: () => onImagePreview(selectedImages[0]) }] : undefined}
      headings={seoTableHeadings(tr, { fourth: tr ? "ALT metni" : "ALT text", fifth: "" })}
      emptyState={emptyState(tr ? "Görsel bulunamadı" : "No images found")}
      pagination={filteredImageRows.length > imagePageSize ? {
        hasPrevious: imagePage > 1,
        hasNext: imagePage < imageTotalPages,
        onPrevious: () => setImagePage((value) => Math.max(1, value - 1)),
        onNext: () => setImagePage((value) => Math.min(imageTotalPages, value + 1)),
        label: pageLabel(imagePage, imageTotalPages),
      } : undefined}
    >
      {visibleImageRows.map((row, index) => {
        const id = String(row.mediaId);
        const alt = String(row.altTextEffective || "");
        const quality = row.altQuality?.key || "missing";
        return (
          <IndexTable.Row id={id} key={id} position={index} selected={selectedImageIds.includes(id)}>
            <IndexTable.Cell><NameCell image={row.url || ImageIcon} title={row.productTitle} /></IndexTable.Cell>
            <IndexTable.Cell><StatusCell {...productStatus(row.productStatus)} /></IndexTable.Cell>
            <IndexTable.Cell><Col index={2}><ScoreBadge score={ALT_SCORE[quality] ?? 0} /></Col></IndexTable.Cell>
            <IndexTable.Cell><MetaCell index={3} value={alt} max={125} tr={tr} /></IndexTable.Cell>
            <IndexTable.Cell><EmptyCell index={4} /></IndexTable.Cell>
          </IndexTable.Row>
        );
      })}
    </IndexTable>
  );

  const articleIds = pagedBlogArticles.map((article) => String(article.id));
  const articlesTable = (
    <IndexTable
      resourceName={tr ? resourceName("yazı", "yazı") : resourceName("article", "articles")}
      itemCount={pagedBlogArticles.length}
      selectedItemsCount={articleIds.filter((id) => selectedArticleIds.includes(id)).length}
      onSelectionChange={(type, isSelecting, selection) => onArticleSelectionChange(nextSelection(selectedArticleIds, articleIds, type, isSelecting, selection))}
      promotedBulkActions={[{ content: `${tr ? "Blog SEO üret" : "Generate blog SEO"} (${selectedArticleIds.length})`, onAction: () => setBlogGenModalOpen(true) }]}
      headings={seoTableHeadings(tr)}
      emptyState={emptyState(tr ? "Blog yazısı bulunamadı" : "No blog articles found")}
      pagination={blogTotalPages > 1 ? {
        hasPrevious: blogPage > 1,
        hasNext: blogPage < blogTotalPages,
        onPrevious: onBlogPrev,
        onNext: onBlogNext,
        label: pageLabel(blogPage, blogTotalPages),
      } : undefined}
    >
      {pagedBlogArticles.map((article, index) => {
        const id = String(article.id);
        const date = article.publishedAt ? new Date(article.publishedAt).toLocaleDateString(tr ? "tr-TR" : "en-US") : null;
        return (
          <IndexTable.Row id={id} key={id} position={index} selected={selectedArticleIds.includes(id)}>
            <IndexTable.Cell><NameCell image={article.image?.url || BlogIcon} title={article.title} subtitle={[article.blogTitle, date].filter(Boolean).join(" · ")} /></IndexTable.Cell>
            <IndexTable.Cell><StatusCell tone={article.isPublished ? "success" : "info"} label={article.isPublished ? (tr ? "Yayında" : "Published") : (tr ? "Taslak" : "Draft")} /></IndexTable.Cell>
            <IndexTable.Cell><Col index={2}><ScoreBadge score={articleScores.get(id)} /></Col></IndexTable.Cell>
            <IndexTable.Cell><MetaCell index={3} value={article.seo?.title || article.metaTitle} max={60} tr={tr} /></IndexTable.Cell>
            <IndexTable.Cell><MetaCell index={4} value={article.seo?.description || article.metaDescription} max={160} tr={tr} /></IndexTable.Cell>
          </IndexTable.Row>
        );
      })}
    </IndexTable>
  );

  const tabError = data.tabError || (selectedTab === "articles" && data.blogError);
  const placeholder = {
    products: tr ? "Ürünlerde ara" : "Search products",
    images: tr ? "Görsellerde ara" : "Search images",
    articles: tr ? "Blog yazılarında ara" : "Search blog articles",
    collections: tr ? "Koleksiyonlarda ara" : "Search collections",
    pages: tr ? "Sayfalarda ara" : "Search pages",
  }[selectedTab];

  // App Bridge toast works inside the Shopify Admin without a Polaris <Frame>.
  const notify = (content, action) => {
    try {
      window.shopify?.toast?.show(content, {
        duration: 4000,
        ...(action ? { action: action.content, onAction: action.onAction } : {}),
      });
    } catch {
      // Toasts are informational only; never break the page if App Bridge is unavailable.
    }
  };
  const excludeItem = (ids, id, onChange, label) => {
    const previous = [...ids];
    const next = ids.filter((item) => String(item) !== String(id));
    onChange(next);
    notify(`${label} ${tr ? "hariç bırakıldı" : "excluded"}`, { content: tr ? "Geri al" : "Undo", onAction: () => onChange(previous) });
  };

  return (
    <>
      <Card padding="0">
        <IndexFilters
          tabs={filterTabs}
          selected={selectedIndex}
          onSelect={(index) => setTabById(filterTabs[index]?.id || "products")}
          canCreateNewView={false}
          queryValue={query}
          queryPlaceholder={placeholder}
          onQueryChange={setQuery}
          onQueryClear={() => setQuery("")}
          filters={filters}
          appliedFilters={appliedFilters}
          onClearAll={clearAll}
          sortOptions={sortOptions}
          sortSelected={sortOptions ? [sortOptions.find((option) => option.value.startsWith(`${productSort || "updated"} `))?.value || "updated desc"] : undefined}
          onSort={sortOptions ? (value) => onProductSortChange(String(value[0] || "updated").split(" ")[0]) : undefined}
          mode={mode}
          setMode={setMode}
          cancelAction={{ onAction: clearAll }}
        />
        <Box paddingInline="300" paddingBlock="200" borderBlockEndWidth="025" borderColor="border">
          <ButtonGroup variant="segmented">
            {quickViews.map((view) => (
              <Button key={view.id} size="slim" pressed={view.active} onClick={view.apply}>{view.label}</Button>
            ))}
          </ButtonGroup>
        </Box>
        {tabError ? (
          <Box padding="400">
            <Banner tone="critical" title={tr ? "Bu sekme yüklenemedi" : "This tab could not be loaded"} action={{ content: tr ? "Tekrar dene" : "Try again", onAction: () => window.location.reload() }}>{tabError}</Banner>
          </Box>
        ) : isContentTab ? (
          <ContentSeoPanel kind={selectedTab} items={data.contentItems || []} tr={tr} billing={data.billing} error={data.contentError} query={contentQuery} missing={contentMissing} />
        ) : selectedTab === "products" ? productsTable : selectedTab === "images" ? imagesTable : articlesTable}
      </Card>
      <Modal open={productsGenModalOpen} onClose={() => setProductsGenModalOpen(false)} title={isTurkish ? "Ürün SEO üretimi" : "Generate product SEO"} primaryAction={{ content: isTurkish ? "Üretimi başlat" : "Start generation", onAction: startGeneration, loading: generationLoading, disabled: !selectedProductIds.length || (!genTitle && !genDescription) }} secondaryActions={[{ content: isTurkish ? "İptal" : "Cancel", onAction: () => setProductsGenModalOpen(false) }]}><Modal.Section><BlockStack gap="300"><Text as="p">{selectedProductIds.length} {isTurkish ? "ürün seçildi" : "products selected"}</Text>{selectedProductIds.slice(0, 10).map((id) => { const product = products.find((item) => String(item.id) === String(id)); return <InlineStack key={id} align="space-between"><Text as="span" variant="bodySm">{product?.title || id}</Text><Button variant="plain" onClick={() => excludeItem(selectedProductIds, id, onProductSelectionChange, product?.title || id)}>{isTurkish ? "Hariç bırak" : "Exclude"}</Button></InlineStack>; })}<Text as="p" variant="bodySm" tone="subdued">{isPro ? (isTurkish ? "Pro plan: limit uygulanmaz." : "Pro plan: no monthly limit.") : `${isTurkish ? "Bu işlem" : "This run uses"} ${selectedProductIds.length} ${isTurkish ? `hak (${freeRemaining} kaldı)` : `credits (${freeRemaining} remaining)`}. ~${Math.max(1, Math.ceil(selectedProductIds.length / 10))} min.`}</Text><InlineStack gap="300"><Checkbox label="Title" checked={genTitle} onChange={setGenTitle} /><Checkbox label="Description" checked={genDescription} onChange={setGenDescription} /></InlineStack></BlockStack></Modal.Section></Modal>
      <Modal open={imageGenModalOpen} onClose={() => setImageGenModalOpen(false)} title={isTurkish ? "ALT metni üretimi" : "Generate ALT text"} primaryAction={{ content: isTurkish ? "Üretimi başlat" : "Start generation", onAction: startImageGeneration, loading: generationLoading, disabled: !selectedImageIds.length || (!isPro && selectedImageIds.length > freeRemaining) }} secondaryActions={[{ content: isTurkish ? "İptal" : "Cancel", onAction: () => setImageGenModalOpen(false) }]}><Modal.Section><BlockStack gap="200"><Text as="p">{selectedImageIds.length} {isTurkish ? "görsel seçildi" : "images selected"} · ~{Math.max(1, Math.ceil(selectedImageIds.length / 10))} min.</Text>{selectedImages.slice(0, 5).map((row) => <InlineStack key={row.mediaId} gap="200" blockAlign="center"><Thumbnail source={row.url} alt={row.productTitle} size="small" /><Text as="span" variant="bodySm">{row.altTextEffective || (isTurkish ? "Mevcut ALT yok" : "No current ALT")}</Text><Button variant="plain" onClick={() => excludeItem(selectedImageIds, row.mediaId, onImageSelectionChange, row.productTitle)}>{isTurkish ? "Hariç bırak" : "Exclude"}</Button></InlineStack>)}{!isPro ? <Text as="p" variant="bodySm" tone={selectedImageIds.length > freeRemaining ? "critical" : "subdued"}>{selectedImageIds.length > freeRemaining ? (isTurkish ? `Ücretsiz planda bu ay ${freeRemaining} üretim hakkınız kaldı. Seçimi azaltın veya Pro'ya geçin.` : `You have ${freeRemaining} free generations left this month. Select fewer images or upgrade to Pro.`) : (isTurkish ? `Bu işlem ${selectedImageIds.length} hak kullanır (${freeRemaining} kaldı).` : `This run uses ${selectedImageIds.length} credits (${freeRemaining} remaining).`)}</Text> : null}</BlockStack></Modal.Section></Modal>
      <Modal open={blogGenModalOpen} onClose={() => setBlogGenModalOpen(false)} title={isTurkish ? "Blog SEO üretimi" : "Generate blog SEO"} primaryAction={{ content: isTurkish ? "Üretimi başlat" : "Start generation", onAction: startBlogGeneration, loading: generationLoading, disabled: !selectedArticleIds.length || (!blogGenTitle && !blogGenDescription) }} secondaryActions={[{ content: isTurkish ? "İptal" : "Cancel", onAction: () => setBlogGenModalOpen(false) }]}><Modal.Section><BlockStack gap="300"><Text as="p">{selectedArticleIds.length} {isTurkish ? "blog yazısı seçildi" : "articles selected"} · ~{Math.max(1, Math.ceil(selectedArticleIds.length / 10))} min.</Text>{selectedArticleIds.slice(0, 5).map((id) => { const article = pagedBlogArticles.find((item) => String(item.id) === String(id)); return <InlineStack key={id} align="space-between"><Text as="span" variant="bodySm">{article?.title || id}</Text><Button variant="plain" onClick={() => excludeItem(selectedArticleIds, id, onArticleSelectionChange, article?.title || id)}>{isTurkish ? "Hariç bırak" : "Exclude"}</Button></InlineStack>; })}<InlineStack gap="300"><Checkbox label="Title" checked={blogGenTitle} onChange={setBlogGenTitle} /><Checkbox label="Description" checked={blogGenDescription} onChange={setBlogGenDescription} /></InlineStack></BlockStack></Modal.Section></Modal>
      <Modal open={isImagePreviewOpen} onClose={onCloseImagePreview} title={isTurkish ? "Görsel ayrıntıları" : "Image details"} primaryAction={{ content: isTurkish ? "ALT kaydet" : "Save ALT", onAction: onSaveImageAlt, loading: imageSaveLoading }} secondaryActions={[{ content: isTurkish ? "Kapat" : "Close", onAction: onCloseImagePreview }]}><Modal.Section><BlockStack gap="300"><Thumbnail source={imagePreviewRow?.url} alt={imagePreviewRow?.productTitle || "Image"} size="large" /><Text as="p" fontWeight="semibold">{imagePreviewRow?.productTitle}</Text><TextField label={isTurkish ? "Mevcut ALT metni" : "Current ALT text"} value={imageAltDraft} onChange={setImageAltDraft} autoComplete="off" /></BlockStack></Modal.Section></Modal>
      {generationJob ? <Banner tone="info"><BlockStack gap="200"><Text as="p">{generationJob.processed} / {generationJob.total} {isTurkish ? "öğe işlendi" : "items processed"}</Text><ProgressBar progress={generationJob.progress} /><Button variant="primary" onClick={onGenerationHistory}>{isTurkish ? "Üretim geçmişine git" : "Go to Generation History"}</Button></BlockStack></Banner> : null}
    </>
  );
}

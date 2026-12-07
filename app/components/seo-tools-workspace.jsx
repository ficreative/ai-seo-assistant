import { useEffect, useMemo, useState } from "react";
import { ContentSeoPanel } from "./content-seo-panel.jsx";
import { ScoreBadge } from "./score-badge.jsx";
import {
  Badge,
  Banner,
  Button,
  BlockStack,
  Box,
  Card,
  Checkbox,
  Divider,
  EmptyState,
  InlineStack,
  InlineGrid,
  Modal,
  ProgressBar,
  ResourceItem,
  ResourceList,
  Tabs,
  Text,
  TextField,
  Select,
  Pagination,
  Thumbnail,
} from "@shopify/polaris";

const ALT_QUALITY_TR = { good: "İyi", review: "İncelenmeli", missing: "Eksik" };

function countImages(products) {
  return (products || []).reduce((total, product) => total + (product.images || []).length, 0);
}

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
  imageQueryValue, onImageQueryChange, imageAltTab, onImageAltTabChange,
  blogQueryValue, onBlogQueryChange, blogStatusTab, onBlogStatusChange,
  onClearFilters, onClearImageFilters, onClearBlogFilters,
  productsPageInfo, productsPage, productsPageSize, productsTotalCount,
  onProductsNext, onProductsPrev, onProductsPageSizeChange,
  blogPage, blogTotalPages, blogPageSize, filteredBlogArticles, onBlogNext, onBlogPrev, onBlogPageSizeChange,
  onSelectProductsPage, onSelectAllProducts, onSelectImagesPage, onSelectAllImages,
  onSelectBlogPage, onSelectAllBlog, productPreview, setProductPreview,
  imagePreviewRow, isImagePreviewOpen, onImagePreview, onCloseImagePreview,
  imageAltDraft, setImageAltDraft, onSaveImageAlt, imageSaveLoading,
}) {
  const [imagePage, setImagePage] = useState(1);
  const [articlePreview, setArticlePreview] = useState(null);
  const [tableDensity, setTableDensity] = useState("comfortable");
  const [lastRefreshAt, setLastRefreshAt] = useState(() => new Date());
  useEffect(() => {
    setLastRefreshAt(new Date());
  }, [selectedTab, data.productsTotalCount, data.imageProducts, data.blogArticles]);
  const imagePageSize = 25;
  const imageTotalPages = Math.max(1, Math.ceil(filteredImageRows.length / imagePageSize));
  const visibleImageRows = filteredImageRows.slice((imagePage - 1) * imagePageSize, imagePage * imagePageSize);
  const isContentTab = selectedTab === "collections" || selectedTab === "pages";
  const selectedIndex = Math.max(0, tabs.findIndex((tab) => tab.id === selectedTab));
  const displayTabs = tabs.map((tab) => {
    const tabSelectedCount = tab.id === "products" ? selectedProductIds.length : tab.id === "images" ? selectedImageIds.length : tab.id === "articles" ? selectedArticleIds.length : 0;
    const selectedLabel = isTurkish ? "seçili" : "selected";
    return tabSelectedCount ? { ...tab, content: `${tab.content} · ${tabSelectedCount} ${selectedLabel}` } : tab;
  });
  const selectedImages = filteredImageRows.filter((row) => selectedImageIds.includes(String(row.mediaId)));
  const selectedCount = selectedTab === "products" ? selectedProductIds.length : selectedTab === "images" ? selectedImageIds.length : selectedArticleIds.length;
  const productCount = Number(data.productsTotalCount || products.length);
  const imageCount = countImages(data.imageProducts);
  const articleCount = Number((data.blogArticles || []).length);
  const title = selectedTab === "products" ? (isTurkish ? "Ürün SEO" : "Product SEO") : selectedTab === "images" ? (isTurkish ? "Görsel ALT metinleri" : "Image ALT text") : (isTurkish ? "Blog SEO" : "Blog SEO");
  const description = selectedTab === "products" ? (isTurkish ? "Ürün title ve description alanlarını yönetin." : "Manage product title and description fields.") : selectedTab === "images" ? (isTurkish ? "Görselleri seçin ve ALT metni üretin." : "Select images and generate ALT text.") : (isTurkish ? "Blog yazıları için title ve description üretin." : "Generate titles and descriptions for blog articles.");
  const emptyCopy = selectedTab === "products" ? (isTurkish ? "Ürün bulunamadı. Filtreleri temizleyin veya mağazanızı yenileyin." : "No products found. Clear filters or refresh your store.") : selectedTab === "images" ? (isTurkish ? "Görsel bulunamadı. Ürünlerinizdeki görseller burada görünür." : "No images found. Images from your products appear here.") : (isTurkish ? "Blog yazısı bulunamadı." : "No blog articles found.");
  const labels = useMemo(() => isTurkish ? {
    selected: "seçildi", results: "sonuç", missing: "eksik", needsReview: "inceleme gerekli", published: "yayınlandı",
    refreshed: "Son yenileme", density: "Satır yoğunluğu", comfortable: "Rahat", compact: "Sıkı",
  } : {
    selected: "selected", results: "results", missing: "missing", needsReview: "needs review", published: "published",
    refreshed: "Last refreshed", density: "Row density", comfortable: "Comfortable", compact: "Compact",
  }, [isTurkish]);
  const productMetrics = useMemo(() => {
    const complete = products.filter((item) => String(item?.seo?.title || "").trim() && String(item?.seo?.description || "").trim()).length;
    // Same scoring as the "SEO score" filter, so the count matches what the click shows.
    const critical = products.filter((item) => seoAuditById.get(String(item.id))?.grade === "critical").length;
    return [
      { label: isTurkish ? "Toplam" : "Total", value: productCount, tone: "info", onSelect: () => onScoreBandChange(""), active: !scoreBand },
      { label: isTurkish ? "Tamamlandı" : "Complete", value: complete, tone: "success" },
      { label: isTurkish ? "Kritik" : "Critical", value: critical, tone: critical ? "critical" : "success", onSelect: () => onScoreBandChange("critical"), active: scoreBand === "critical" },
    ];
  }, [isTurkish, productCount, products, scoreBand, onScoreBandChange, seoAuditById]);
  const imageMetrics = useMemo(() => {
    const missing = filteredImageRows.filter((row) => !String(row.altTextEffective || row.altText || "").trim()).length;
    const review = filteredImageRows.filter((row) => row.altQuality?.key === "review").length;
    return [
      { label: isTurkish ? "Toplam" : "Total", value: imageCount, tone: "info", onSelect: () => onImageAltTabChange("all"), active: imageAltTab === "all" },
      { label: isTurkish ? "ALT eksik" : "ALT missing", value: missing, tone: missing ? "warning" : "success", onSelect: () => onImageAltTabChange("empty"), active: imageAltTab === "empty" },
      { label: isTurkish ? "İnceleme gerekli" : "Needs review", value: review, tone: review ? "warning" : "success" },
    ];
  }, [filteredImageRows, imageCount, isTurkish, imageAltTab, onImageAltTabChange]);
  const blogMetrics = useMemo(() => {
    const published = (data.blogArticles || []).filter((article) => article.isPublished).length;
    const missing = (data.blogArticles || []).filter((article) => !String(article.seo?.title || article.metaTitle || "").trim() || !String(article.seo?.description || article.metaDescription || "").trim()).length;
    return [
      { label: isTurkish ? "Toplam" : "Total", value: articleCount, tone: "info", onSelect: () => onBlogStatusChange("all"), active: blogStatusTab === "all" },
      { label: isTurkish ? "Yayınlandı" : "Published", value: published, tone: "success", onSelect: () => onBlogStatusChange("published"), active: blogStatusTab === "published" },
      { label: isTurkish ? "Meta etiketi eksik" : "Metadata missing", value: missing, tone: missing ? "warning" : "success" },
    ];
  }, [articleCount, data.blogArticles, isTurkish, blogStatusTab, onBlogStatusChange]);
  const metrics = selectedTab === "products" ? productMetrics : selectedTab === "images" ? imageMetrics : blogMetrics;
  const activeFilters = [
    ...(selectedTab === "products" ? [
      queryValue && { label: `${isTurkish ? "Arama" : "Search"}: ${queryValue}`, clear: () => onQueryChange("") },
      statusTab !== "all" && { label: `${isTurkish ? "Durum" : "Status"}: ${statusTab}`, clear: () => onStatusChange("all") },
      scoreBand && { label: `${isTurkish ? "Skor" : "Score"}: ${scoreBand}`, clear: () => onScoreBandChange("") },
    ] : []),
    ...(selectedTab === "images" ? [
      imageQueryValue && { label: `${isTurkish ? "Arama" : "Search"}: ${imageQueryValue}`, clear: () => onImageQueryChange("") },
      imageAltTab !== "all" && { label: `${isTurkish ? "ALT" : "ALT"}: ${imageAltTab}`, clear: () => onImageAltTabChange("all") },
    ] : []),
    ...(selectedTab === "articles" ? [
      blogQueryValue && { label: `${isTurkish ? "Arama" : "Search"}: ${blogQueryValue}`, clear: () => onBlogQueryChange("") },
      blogStatusTab !== "all" && { label: `${isTurkish ? "Yayın" : "Status"}: ${blogStatusTab}`, clear: () => onBlogStatusChange("all") },
    ] : []),
  ].filter(Boolean);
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
    notify(`${label} ${isTurkish ? "hariç bırakıldı" : "excluded"}`, { content: isTurkish ? "Geri al" : "Undo", onAction: () => onChange(previous) });
  };
  const clearActiveFilters = selectedTab === "products" ? onClearFilters : selectedTab === "images" ? onClearImageFilters : onClearBlogFilters;
  const openPrimaryAction = () => {
    if (!selectedCount) return;
    if (selectedTab === "products") setProductsGenModalOpen(true);
    else if (selectedTab === "images") setImageGenModalOpen(true);
    else setBlogGenModalOpen(true);
  };
  const primaryActionLabel = selectedTab === "products" ? (isTurkish ? "SEO üret" : "Generate SEO") : selectedTab === "images" ? (isTurkish ? "ALT üret" : "Generate ALT") : (isTurkish ? "Blog SEO üret" : "Generate blog SEO");

  return (
    <>
      <Card>
        <BlockStack gap="400">
          <Tabs tabs={displayTabs} selected={selectedIndex} onSelect={(index) => setTabById(displayTabs[index]?.id || "products")} fitted />
          {isContentTab ? (
            <ContentSeoPanel kind={selectedTab} items={data.contentItems || []} tr={isTurkish} billing={data.billing} error={data.contentError} />
          ) : (<>
          <Box padding="400" background="bg-surface-secondary" borderRadius="200">
            <BlockStack gap="200">
              <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
                <BlockStack gap="100"><Text as="h2" variant="headingMd">{title}</Text><Text as="p" tone="subdued">{description}</Text><Text as="span" variant="bodySm" tone="subdued">{labels.refreshed}: {lastRefreshAt.toLocaleTimeString(isTurkish ? "tr-TR" : "en-US", { hour: "2-digit", minute: "2-digit" })}</Text></BlockStack>
                <Button variant="primary" disabled={!selectedCount} onClick={openPrimaryAction}>{primaryActionLabel}</Button>
              </InlineStack>
              <InlineStack gap="200" blockAlign="center" wrap>
                {metrics.map((metric) => {
                  const content = <InlineStack gap="100" blockAlign="center"><Badge tone={metric.tone}>{metric.value}</Badge><Text as="span" variant="bodySm">{metric.label}</Text></InlineStack>;
                  // Only metrics that map to a real filter are clickable; the others are plain counts.
                  return metric.onSelect
                    ? <Button key={metric.label} variant="tertiary" pressed={Boolean(metric.active)} onClick={metric.onSelect}>{content}</Button>
                    : <Box key={metric.label} paddingInline="200">{content}</Box>;
                })}
                <Text as="span" variant="bodySm" tone="subdued" aria-live="polite">{selectedCount} {labels.selected}</Text>
              </InlineStack>
            </BlockStack>
          </Box>
          <Box paddingInline="400">
            <BlockStack gap="200">
              <InlineGrid columns={{ xs: 1, sm: 4 }} gap="200">
                <Box minWidth="0">
                  <TextField
                    label={isTurkish ? "Ara" : "Search"}
                    labelHidden
                    value={selectedTab === "products" ? queryValue : selectedTab === "images" ? imageQueryValue : blogQueryValue}
                    onChange={selectedTab === "products" ? onQueryChange : selectedTab === "images" ? onImageQueryChange : onBlogQueryChange}
                    placeholder={isTurkish ? "Bu sekmede ürün, görsel veya yazı ara" : "Search products, images or articles in this tab"}
                    clearButton
                    onClear={selectedTab === "products" ? () => onQueryChange("") : selectedTab === "images" ? () => onImageQueryChange("") : () => onBlogQueryChange("")}
                  />
                </Box>
                <Box minWidth="0">{selectedTab === "products" ? <Select label={isTurkish ? "Durum" : "Status"} labelHidden options={[{ label: isTurkish ? "Tüm durumlar" : "All statuses", value: "all" }, { label: isTurkish ? "Aktif" : "Active", value: "active" }, { label: isTurkish ? "Taslak" : "Draft", value: "draft" }, { label: isTurkish ? "Arşivlendi" : "Archived", value: "archived" }]} value={statusTab} onChange={onStatusChange} /> : selectedTab === "images" ? <Select label={isTurkish ? "ALT durumu" : "ALT status"} labelHidden options={[{ label: isTurkish ? "Tüm ALT durumları" : "All ALT statuses", value: "all" }, { label: isTurkish ? "Eksik" : "Missing", value: "empty" }, { label: isTurkish ? "Dolu" : "Filled", value: "filled" }]} value={imageAltTab} onChange={onImageAltTabChange} /> : <Select label={isTurkish ? "Yayın durumu" : "Publication status"} labelHidden options={[{ label: isTurkish ? "Tüm yazılar" : "All articles", value: "all" }, { label: isTurkish ? "Yayınlandı" : "Published", value: "published" }, { label: isTurkish ? "Taslak" : "Draft", value: "unpublished" }]} value={blogStatusTab} onChange={onBlogStatusChange} />}</Box>
                <Box minWidth="0">{selectedTab === "products" ? <Select label={isTurkish ? "SEO skoru" : "SEO score"} labelHidden options={[{ label: isTurkish ? "Tüm skorlar" : "All scores", value: "" }, { label: isTurkish ? "Kritik (0–59)" : "Critical (0–59)", value: "critical" }, { label: isTurkish ? "İyileştirme gerekli (60–84)" : "Needs work (60–84)", value: "needs_work" }, { label: isTurkish ? "İyi (85–100)" : "Good (85–100)", value: "good" }]} value={scoreBand} onChange={onScoreBandChange} /> : <Box minHeight="40px" />}</Box>
                <Box minWidth="0"><Select label={labels.density} labelHidden options={[{ label: labels.comfortable, value: "comfortable" }, { label: labels.compact, value: "compact" }]} value={tableDensity} onChange={setTableDensity} /></Box>
              </InlineGrid>
              {activeFilters.length ? <InlineStack gap="100" blockAlign="center" wrap><Text as="span" variant="bodySm" tone="subdued">{isTurkish ? "Aktif filtreler:" : "Active filters:"}</Text>{activeFilters.map((filter) => <Button key={filter.label} size="slim" onClick={filter.clear}>{filter.label} ×</Button>)}<Button variant="plain" onClick={clearActiveFilters}>{isTurkish ? "Tümünü temizle" : "Clear all"}</Button></InlineStack> : null}
              <InlineStack gap="200" blockAlign="center" wrap>
                <div aria-live="polite"><Text as="span" variant="bodySm" tone="subdued">{selectedTab === "products" ? `${productsTotalCount} ${isTurkish ? "sonuç" : "results"}` : selectedTab === "images" ? `${filteredImageRows.length} ${isTurkish ? "görsel" : "images"}` : `${filteredBlogArticles.length} ${isTurkish ? "yazı" : "articles"}`}</Text></div>
                {selectedTab === "products" ? <><Button size="slim" onClick={() => onSelectProductsPage(filteredProducts.map((item) => item.id))}>{isTurkish ? "Bu sayfayı seç" : "Select page"}</Button><Button size="slim" onClick={() => onSelectAllProducts(filteredProducts.map((item) => item.id))}>{isTurkish ? "Tüm sonuçları seç" : "Select all results"}</Button></> : null}
                {selectedTab === "images" ? <><Button size="slim" onClick={() => onSelectImagesPage(visibleImageRows.map((item) => item.mediaId))}>{isTurkish ? "Bu sayfayı seç" : "Select page"}</Button><Button size="slim" onClick={() => onSelectAllImages(filteredImageRows.map((item) => item.mediaId))}>{isTurkish ? "Tüm görselleri seç" : "Select all images"}</Button></> : null}
                {selectedTab === "articles" ? <><Button size="slim" onClick={() => onSelectBlogPage(pagedBlogArticles.map((item) => item.id))}>{isTurkish ? "Bu sayfayı seç" : "Select page"}</Button><Button size="slim" onClick={() => onSelectAllBlog(filteredBlogArticles.map((item) => item.id))}>{isTurkish ? "Tüm yazıları seç" : "Select all articles"}</Button></> : null}
              </InlineStack>
            </BlockStack>
          </Box>
          {data.tabError || (selectedTab === "articles" && data.blogError) ? <Box padding="400"><Banner tone="critical" title={isTurkish ? "Bu sekme yüklenemedi" : "This tab could not be loaded"} action={{ content: isTurkish ? "Tekrar dene" : "Try again", onAction: () => window.location.reload() }}>{data.tabError || data.blogError}</Banner></Box> : selectedTab === "products" ? (
            filteredProducts.length ? <ResourceList resourceName={isTurkish ? { singular: "ürün", plural: "ürün" } : { singular: "product", plural: "products" }} items={filteredProducts} selectedItems={selectedProductIds} onSelectionChange={onProductSelectionChange} selectable bulkActions={[{ content: isTurkish ? "Ürün SEO üret" : "Generate product SEO", onAction: () => setProductsGenModalOpen(true), disabled: !selectedProductIds.length }]} renderItem={(product) => {
              const score = seoAuditById.get(String(product.id))?.score;
              const seoTitle = String(product.seo?.title || "");
              const seoDescription = String(product.seo?.description || "");
              return <ResourceItem id={product.id} accessibilityLabel={product.title} persistActions media={<Thumbnail source={product.featuredImage?.url || undefined} alt={product.title} size="small" />}><BlockStack gap={tableDensity === "compact" ? "050" : "100"}><Text as="span" variant="bodyMd" fontWeight="semibold">{product.title}</Text><InlineStack gap="200" blockAlign="center" wrap><ScoreBadge score={score} /><Text as="span" variant="bodySm" tone="subdued">{seoTitle || (isTurkish ? "Meta title eksik" : "Meta title missing")} · {seoTitle.length}/60</Text><Text as="span" variant="bodySm" tone="subdued">{seoDescription.length}/160</Text><Button variant="plain" onClick={() => setProductPreview({ ...product, seoTitle, seoDesc: seoDescription })}>{isTurkish ? "Önizle" : "Preview"}</Button></InlineStack></BlockStack></ResourceItem>;
            }} /> : <EmptyState heading={isTurkish ? "Ürün bulunamadı" : "No products found"} action={{ content: isTurkish ? "Listeyi yenile" : "Refresh list", onAction: () => window.location.reload() }}><p>{emptyCopy}</p></EmptyState>
          ) : selectedTab === "images" ? (
            visibleImageRows.length ? <ResourceList resourceName={isTurkish ? { singular: "görsel", plural: "görsel" } : { singular: "image", plural: "images" }} items={visibleImageRows} selectedItems={selectedImageIds} onSelectionChange={onImageSelectionChange} selectable bulkActions={[{ content: isTurkish ? "ALT metni üret" : "Generate ALT text", onAction: () => setImageGenModalOpen(true), disabled: !selectedImageIds.length }]} renderItem={(row) => <ResourceItem id={row.mediaId} accessibilityLabel={row.productTitle} media={<Thumbnail source={row.url} alt={row.altTextEffective || row.productTitle} size="small" />}><BlockStack gap="100"><Text as="span" variant="bodyMd" fontWeight="semibold">{row.productTitle}</Text><InlineStack gap="200" blockAlign="center"><Badge tone={row.altQuality?.tone || "warning"}>{isTurkish ? (ALT_QUALITY_TR[row.altQuality?.key] || "ALT eksik") : (row.altQuality?.label || "ALT missing")}</Badge><Text as="span" variant="bodySm" tone="subdued">{row.altTextEffective || (isTurkish ? "ALT metni yok" : "No ALT text")}</Text><Button variant="plain" onClick={() => onImagePreview(row)}>{isTurkish ? "İncele" : "Inspect"}</Button></InlineStack></BlockStack></ResourceItem>} /> : <EmptyState heading={isTurkish ? "Görsel bulunamadı" : "No images found"} action={{ content: isTurkish ? "Listeyi yenile" : "Refresh list", onAction: () => window.location.reload() }}><p>{emptyCopy}</p></EmptyState>
          ) : (
            pagedBlogArticles.length ? <ResourceList resourceName={isTurkish ? { singular: "yazı", plural: "yazı" } : { singular: "article", plural: "articles" }} items={pagedBlogArticles} selectedItems={selectedArticleIds} onSelectionChange={onArticleSelectionChange} selectable bulkActions={[{ content: isTurkish ? "Blog SEO üret" : "Generate blog SEO", onAction: () => setBlogGenModalOpen(true), disabled: !selectedArticleIds.length }]} renderItem={(article) => <ResourceItem id={article.id} accessibilityLabel={article.title}><BlockStack gap="100"><InlineStack align="space-between" blockAlign="center" gap="200"><Text as="span" variant="bodyMd" fontWeight="semibold">{article.title}</Text><Button variant="plain" onClick={() => setArticlePreview(article)}>{isTurkish ? "Önizle" : "Preview"}</Button></InlineStack><InlineStack gap="200" blockAlign="center" wrap><Badge tone={article.isPublished ? "success" : "attention"}>{article.isPublished ? (isTurkish ? "Yayınlandı" : "Published") : (isTurkish ? "Taslak" : "Draft")}</Badge><Text as="span" variant="bodySm" tone="subdued">{article.blogTitle} · {article.author || "—"} · {article.publishedAt ? new Date(article.publishedAt).toLocaleDateString(isTurkish ? "tr-TR" : "en-US") : "—"} · {article.wordCount || 0} {isTurkish ? "kelime" : "words"}</Text></InlineStack></BlockStack></ResourceItem>} /> : <EmptyState heading={isTurkish ? "Blog yazısı bulunamadı" : "No blog articles found"} action={{ content: isTurkish ? "Listeyi yenile" : "Refresh list", onAction: () => window.location.reload() }}><p>{emptyCopy}</p></EmptyState>
          )}
          {selectedTab === "products" && productsPageInfo ? <InlineStack align="space-between" blockAlign="center" gap="200" wrap><Text as="span" variant="bodySm" tone="subdued">{productsPage} / {Math.max(1, Math.ceil(productsTotalCount / Math.max(1, productsPageSize)))}</Text><InlineStack gap="200"><Button onClick={onProductsPrev} disabled={!productsPageInfo.hasPreviousPage}>‹</Button><Button onClick={onProductsNext} disabled={!productsPageInfo.hasNextPage}>›</Button><Select label="Rows" labelHidden options={[{ label: "25", value: "25" }, { label: "50", value: "50" }, { label: "100", value: "100" }]} value={String(productsPageSize)} onChange={onProductsPageSizeChange} /></InlineStack></InlineStack> : null}
          {selectedTab === "images" && filteredImageRows.length > imagePageSize ? <Pagination hasPrevious={imagePage > 1} onPrevious={() => setImagePage((value) => Math.max(1, value - 1))} hasNext={imagePage < imageTotalPages} onNext={() => setImagePage((value) => Math.min(imageTotalPages, value + 1))} label={`${imagePage} / ${imageTotalPages}`} /> : null}
          {selectedTab === "articles" && blogTotalPages > 1 ? <Pagination hasPrevious={blogPage > 1} onPrevious={onBlogPrev} hasNext={blogPage < blogTotalPages} onNext={onBlogNext} label={`${blogPage} / ${blogTotalPages}`} /> : null}
          </>)}
        </BlockStack>
      </Card>
      <Modal open={productsGenModalOpen} onClose={() => setProductsGenModalOpen(false)} title={isTurkish ? "Ürün SEO üretimi" : "Generate product SEO"} primaryAction={{ content: isTurkish ? "Üretimi başlat" : "Start generation", onAction: startGeneration, loading: generationLoading, disabled: !selectedProductIds.length || (!genTitle && !genDescription) }} secondaryActions={[{ content: isTurkish ? "İptal" : "Cancel", onAction: () => setProductsGenModalOpen(false) }]}><Modal.Section><BlockStack gap="300"><Text as="p">{selectedProductIds.length} {isTurkish ? "ürün seçildi" : "products selected"}</Text>{selectedProductIds.slice(0, 10).map((id) => { const product = products.find((item) => String(item.id) === String(id)); return <InlineStack key={id} align="space-between"><Text as="span" variant="bodySm">{product?.title || id}</Text><Button variant="plain" onClick={() => excludeItem(selectedProductIds, id, onProductSelectionChange, product?.title || id)}>{isTurkish ? "Hariç bırak" : "Exclude"}</Button></InlineStack>; })}<Text as="p" variant="bodySm" tone="subdued">{isPro ? (isTurkish ? "Pro plan: limit uygulanmaz." : "Pro plan: no monthly limit.") : `${isTurkish ? "Bu işlem" : "This run uses"} ${selectedProductIds.length} ${isTurkish ? `hak (${freeRemaining} kaldı)` : `credits (${freeRemaining} remaining)`}. ~${Math.max(1, Math.ceil(selectedProductIds.length / 10))} min.`}</Text><InlineStack gap="300"><Checkbox label="Title" checked={genTitle} onChange={setGenTitle} /><Checkbox label="Description" checked={genDescription} onChange={setGenDescription} /></InlineStack></BlockStack></Modal.Section></Modal>
      <Modal open={imageGenModalOpen} onClose={() => setImageGenModalOpen(false)} title={isTurkish ? "ALT metni üretimi" : "Generate ALT text"} primaryAction={{ content: isTurkish ? "Üretimi başlat" : "Start generation", onAction: startImageGeneration, loading: generationLoading, disabled: !selectedImageIds.length || (!isPro && selectedImageIds.length > freeRemaining) }} secondaryActions={[{ content: isTurkish ? "İptal" : "Cancel", onAction: () => setImageGenModalOpen(false) }]}><Modal.Section><BlockStack gap="200"><Text as="p">{selectedImageIds.length} {isTurkish ? "görsel seçildi" : "images selected"} · ~{Math.max(1, Math.ceil(selectedImageIds.length / 10))} min.</Text>{selectedImages.slice(0, 5).map((row) => <InlineStack key={row.mediaId} gap="200" blockAlign="center"><Thumbnail source={row.url} alt={row.productTitle} size="small" /><Text as="span" variant="bodySm">{row.altTextEffective || (isTurkish ? "Mevcut ALT yok" : "No current ALT")}</Text><Button variant="plain" onClick={() => excludeItem(selectedImageIds, row.mediaId, onImageSelectionChange, row.productTitle)}>{isTurkish ? "Hariç bırak" : "Exclude"}</Button></InlineStack>)}{!isPro ? <Text as="p" variant="bodySm" tone={selectedImageIds.length > freeRemaining ? "critical" : "subdued"}>{selectedImageIds.length > freeRemaining ? (isTurkish ? `Ücretsiz planda bu ay ${freeRemaining} üretim hakkınız kaldı. Seçimi azaltın veya Pro'ya geçin.` : `You have ${freeRemaining} free generations left this month. Select fewer images or upgrade to Pro.`) : (isTurkish ? `Bu işlem ${selectedImageIds.length} hak kullanır (${freeRemaining} kaldı).` : `This run uses ${selectedImageIds.length} credits (${freeRemaining} remaining).`)}</Text> : null}</BlockStack></Modal.Section></Modal>
      <Modal open={blogGenModalOpen} onClose={() => setBlogGenModalOpen(false)} title={isTurkish ? "Blog SEO üretimi" : "Generate blog SEO"} primaryAction={{ content: isTurkish ? "Üretimi başlat" : "Start generation", onAction: startBlogGeneration, loading: generationLoading, disabled: !selectedArticleIds.length || (!blogGenTitle && !blogGenDescription) }} secondaryActions={[{ content: isTurkish ? "İptal" : "Cancel", onAction: () => setBlogGenModalOpen(false) }]}><Modal.Section><BlockStack gap="300"><Text as="p">{selectedArticleIds.length} {isTurkish ? "blog yazısı seçildi" : "articles selected"} · ~{Math.max(1, Math.ceil(selectedArticleIds.length / 10))} min.</Text>{selectedArticleIds.slice(0, 5).map((id) => { const article = pagedBlogArticles.find((item) => String(item.id) === String(id)); return <InlineStack key={id} align="space-between"><Text as="span" variant="bodySm">{article?.title || id}</Text><Button variant="plain" onClick={() => excludeItem(selectedArticleIds, id, onArticleSelectionChange, article?.title || id)}>{isTurkish ? "Hariç bırak" : "Exclude"}</Button></InlineStack>; })}<InlineStack gap="300"><Checkbox label="Title" checked={blogGenTitle} onChange={setBlogGenTitle} /><Checkbox label="Description" checked={blogGenDescription} onChange={setBlogGenDescription} /></InlineStack></BlockStack></Modal.Section></Modal>
      <Modal open={Boolean(productPreview)} onClose={() => setProductPreview(null)} title={isTurkish ? "SEO önizlemesi" : "SEO preview"} primaryAction={{ content: isTurkish ? "Kapat" : "Close", onAction: () => setProductPreview(null) }}><Modal.Section><BlockStack gap="200"><Text as="h3" variant="headingMd">{productPreview?.title}</Text><Text as="p" tone="subdued">{productPreview?.seoTitle || (isTurkish ? "Meta title eksik" : "Meta title missing")} · {String(productPreview?.seoTitle || "").length}/60</Text><Text as="p">{productPreview?.seoDesc || (isTurkish ? "Meta description eksik" : "Meta description missing")}</Text><Text as="p" variant="bodySm" tone="subdued">{String(productPreview?.seoDesc || "").length}/160</Text></BlockStack></Modal.Section></Modal>
      <Modal open={Boolean(articlePreview)} onClose={() => setArticlePreview(null)} title={isTurkish ? "Blog SEO önizlemesi" : "Blog SEO preview"} primaryAction={{ content: isTurkish ? "Kapat" : "Close", onAction: () => setArticlePreview(null) }}><Modal.Section><BlockStack gap="200"><Text as="h3" variant="headingMd">{articlePreview?.title}</Text><Text as="p" variant="bodySm" tone="subdued">{articlePreview?.blogTitle || "—"} · {articlePreview?.author || "—"} · {articlePreview?.wordCount || 0} {isTurkish ? "kelime" : "words"}</Text><Divider /><Text as="p" tone={articlePreview?.seoTitle ? undefined : "subdued"}>{articlePreview?.seoTitle || (isTurkish ? "Meta title eksik" : "Meta title missing")}</Text><Text as="p" tone={articlePreview?.seoDescription ? undefined : "subdued"}>{articlePreview?.seoDescription || (isTurkish ? "Meta description eksik" : "Meta description missing")}</Text></BlockStack></Modal.Section></Modal>
      <Modal open={isImagePreviewOpen} onClose={onCloseImagePreview} title={isTurkish ? "Görsel ayrıntıları" : "Image details"} primaryAction={{ content: isTurkish ? "ALT kaydet" : "Save ALT", onAction: onSaveImageAlt, loading: imageSaveLoading }} secondaryActions={[{ content: isTurkish ? "Kapat" : "Close", onAction: onCloseImagePreview }]}><Modal.Section><BlockStack gap="300"><Thumbnail source={imagePreviewRow?.url} alt={imagePreviewRow?.productTitle || "Image"} size="large" /><Text as="p" fontWeight="semibold">{imagePreviewRow?.productTitle}</Text><TextField label={isTurkish ? "Mevcut ALT metni" : "Current ALT text"} value={imageAltDraft} onChange={setImageAltDraft} autoComplete="off" /></BlockStack></Modal.Section></Modal>
      {generationJob ? <Banner tone="info"><BlockStack gap="200"><Text as="p">{generationJob.processed} / {generationJob.total} {isTurkish ? "öğe işlendi" : "items processed"}</Text><ProgressBar progress={generationJob.progress} /><Button variant="primary" onClick={onGenerationHistory}>{isTurkish ? "Üretim geçmişine git" : "Go to Generation History"}</Button></BlockStack></Banner> : null}
    </>
  );
}

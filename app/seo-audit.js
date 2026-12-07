function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalized(value) {
  return clean(value).toLocaleLowerCase("tr-TR");
}

export function auditCatalog(products = []) {
  const titleCounts = new Map();
  const descriptionCounts = new Map();

  for (const product of products) {
    const title = normalized(product?.seo?.title);
    const description = normalized(product?.seo?.description);
    if (title) titleCounts.set(title, (titleCounts.get(title) || 0) + 1);
    if (description) descriptionCounts.set(description, (descriptionCounts.get(description) || 0) + 1);
  }

  const rows = products.map((product) => {
    const issues = [];
    let score = 100;
    const title = clean(product?.seo?.title);
    const description = clean(product?.seo?.description);
    const media = product?.media?.nodes || [];
    const missingAlt = media.filter((item) => !clean(item?.alt ?? item?.image?.altText)).length;

    const add = (severity, key, label, penalty) => {
      issues.push({ severity, key, label });
      score -= penalty;
    };

    if (!title) add("critical", "meta_title", "Meta title is missing", 30);
    else if (title.length < 30) add("warning", "meta_title", "Meta title is shorter than 30 characters", 10);
    else if (title.length > 60) add("warning", "meta_title", "Meta title is longer than 60 characters", 10);

    if (!description) add("critical", "meta_description", "Meta description is missing", 30);
    else if (description.length < 70) add("warning", "meta_description", "Meta description is shorter than 70 characters", 10);
    else if (description.length > 160) add("warning", "meta_description", "Meta description is longer than 160 characters", 10);

    if (title && titleCounts.get(normalized(title)) > 1) add("warning", "duplicate_title", "Meta title is duplicated", 15);
    if (description && descriptionCounts.get(normalized(description)) > 1) add("warning", "duplicate_description", "Meta description is duplicated", 15);
    if (missingAlt) add("warning", "missing_alt", `${missingAlt} product image${missingAlt === 1 ? "" : "s"} missing ALT text`, Math.min(20, missingAlt * 5));

    score = Math.max(0, score);
    return {
      id: product.id,
      title: clean(product.title) || "Untitled product",
      status: product.status,
      image: product.featuredImage?.url || media.find((item) => item?.image?.url)?.image?.url || null,
      metaTitle: title,
      metaDescription: description,
      score,
      grade: score >= 85 ? "good" : score >= 60 ? "needs_work" : "critical",
      issues,
      missingAlt,
    };
  });

  return {
    rows,
    summary: {
      products: rows.length,
      good: rows.filter((row) => row.grade === "good").length,
      needsWork: rows.filter((row) => row.grade === "needs_work").length,
      critical: rows.filter((row) => row.grade === "critical").length,
      averageScore: rows.length ? Math.round(rows.reduce((sum, row) => sum + row.score, 0) / rows.length) : 0,
    },
  };
}

/**
 * Audit collections or pages ({ id, title, metaTitle, metaDescription }) with the same
 * meta tag rules as products (no image ALT check).
 */
export function auditContent(items = []) {
  const result = auditCatalog(items.map((item) => ({
    id: item.id,
    title: item.title,
    seo: { title: item.metaTitle, description: item.metaDescription },
    media: { nodes: [] },
  })));
  return {
    rows: result.rows.map(({ status, missingAlt, ...row }) => ({ ...row, title: clean(row.title) === "Untitled product" ? "Untitled" : row.title })),
    summary: {
      items: result.summary.products,
      good: result.summary.good,
      needsWork: result.summary.needsWork,
      critical: result.summary.critical,
      averageScore: result.summary.averageScore,
    },
  };
}

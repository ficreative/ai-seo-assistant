// Pick the products to feature in the first-run "quick win" card.
// Active products with the lowest SEO score come first; healthy products are never picked.
export function selectQuickWinProducts(rows = [], limit = 3) {
  const max = Math.max(0, Number(limit) || 0);
  if (!max) return [];
  return rows
    .filter((row) => row && row.id && Number(row.score) < 85)
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const activeA = String(a.row.status || "").toUpperCase() === "ACTIVE" ? 0 : 1;
      const activeB = String(b.row.status || "").toUpperCase() === "ACTIVE" ? 0 : 1;
      if (activeA !== activeB) return activeA - activeB;
      if (a.row.score !== b.row.score) return a.row.score - b.row.score;
      return a.index - b.index;
    })
    .slice(0, max)
    .map(({ row }) => ({
      id: String(row.id),
      title: row.title,
      score: row.score,
      metaTitle: row.metaTitle || "",
      metaDescription: row.metaDescription || "",
    }));
}

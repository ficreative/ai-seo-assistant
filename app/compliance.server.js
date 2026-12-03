export async function deleteShopData(db, rawShop) {
  const shop = String(rawShop || "").trim();
  if (!shop) throw new Error("Cannot delete shop data without a shop domain.");

  return db.$transaction([
    db.seoJob.deleteMany({ where: { shop } }),
    db.freePlanUsageMonthly.deleteMany({ where: { shop } }),
    db.billingSubscription.deleteMany({ where: { shop } }),
    db.session.deleteMany({ where: { shop } }),
  ]);
}

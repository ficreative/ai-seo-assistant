function normalizeShop(rawShop) {
  const shop = String(rawShop || "").trim();
  if (!shop) throw new Error("Cannot delete shop data without a shop domain.");
  return shop;
}

/**
 * Full erasure for the `shop/redact` compliance webhook (sent ~48h after uninstall).
 * Removes every shop-owned record the app stores.
 */
export async function deleteShopData(db, rawShop) {
  const shop = normalizeShop(rawShop);

  return db.$transaction([
    db.seoJob.deleteMany({ where: { shop } }),
    db.seoAuditSnapshot.deleteMany({ where: { shop } }),
    db.appNotification.deleteMany({ where: { shop } }),
    db.automationSetting.deleteMany({ where: { shop } }),
    db.freePlanUsageMonthly.deleteMany({ where: { shop } }),
    db.billingSubscription.deleteMany({ where: { shop } }),
    db.session.deleteMany({ where: { shop } }),
  ]);
}

/**
 * Cleanup for `app/uninstalled`: revoke access (sessions) and stop automatic mode.
 * Job history, audit snapshots and the monthly free-usage counter are kept until
 * `shop/redact` arrives, so an immediate uninstall/reinstall cannot reset the Free plan limit
 * and a merchant who reinstalls keeps their history.
 */
export async function deleteShopSessions(db, rawShop) {
  const shop = normalizeShop(rawShop);
  return db.$transaction([
    db.session.deleteMany({ where: { shop } }),
    // Without a session the worker cannot reach the shop, so automatic mode is switched off.
    db.automationSetting.updateMany({ where: { shop }, data: { mode: "off" } }),
  ]);
}

import assert from "node:assert/strict";
import test from "node:test";

import { deleteShopData, deleteShopSessions } from "../app/compliance.server.js";

function fakeDb() {
  const calls = [];
  const model = (name) => ({
    deleteMany(args) {
      calls.push({ name, args });
      return { name, args };
    },
  });

  return {
    calls,
    seoJob: model("seoJob"),
    seoAuditSnapshot: model("seoAuditSnapshot"),
    appNotification: model("appNotification"),
    automationSetting: { ...model("automationSetting"), updateMany(args) { calls.push({ name: "automationSetting.updateMany", args }); return args; } },
    freePlanUsageMonthly: model("freePlanUsageMonthly"),
    billingSubscription: model("billingSubscription"),
    session: model("session"),
    async $transaction(operations) {
      assert.ok(operations.length >= 2);
      return operations;
    },
  };
}

test("deleteShopData deletes every shop-owned database record in one transaction", async () => {
  const db = fakeDb();
  await deleteShopData(db, " example.myshopify.com ");

  assert.deepEqual(
    db.calls.map(({ name }) => name),
    ["seoJob", "seoAuditSnapshot", "appNotification", "automationSetting", "freePlanUsageMonthly", "billingSubscription", "session"],
  );
  for (const call of db.calls) {
    assert.deepEqual(call.args, { where: { shop: "example.myshopify.com" } });
  }
});

test("deleteShopData rejects an empty shop domain", async () => {
  const db = fakeDb();
  await assert.rejects(() => deleteShopData(db, "  "), /without a shop domain/);
  assert.equal(db.calls.length, 0);
});

test("deleteShopSessions only removes sessions so the free-usage counter survives a reinstall", async () => {
  const db = fakeDb();
  await deleteShopSessions(db, "example.myshopify.com");
  assert.deepEqual(db.calls, [
    { name: "session", args: { where: { shop: "example.myshopify.com" } } },
    { name: "automationSetting.updateMany", args: { where: { shop: "example.myshopify.com" }, data: { mode: "off" } } },
  ]);
});

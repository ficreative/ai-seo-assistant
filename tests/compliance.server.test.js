import assert from "node:assert/strict";
import test from "node:test";

import { deleteShopData } from "../app/compliance.server.js";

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
    freePlanUsageMonthly: model("freePlanUsageMonthly"),
    billingSubscription: model("billingSubscription"),
    session: model("session"),
    async $transaction(operations) {
      assert.equal(operations.length, 4);
      return operations;
    },
  };
}

test("deleteShopData deletes every shop-owned database record in one transaction", async () => {
  const db = fakeDb();
  await deleteShopData(db, " example.myshopify.com ");

  assert.deepEqual(
    db.calls.map(({ name }) => name),
    ["seoJob", "freePlanUsageMonthly", "billingSubscription", "session"],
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

// app/routes/webhooks.jsx
import { authenticate } from "../shopify.server";
import db from "../db.server.js";
import { deleteShopData } from "../compliance.server.js";

export const action = async ({ request }) => {
  let webhook;

  try {
    webhook = await authenticate.webhook(request);
  } catch (err) {
    console.error("Webhook verification failed:", err);
    return new Response("Unauthorized", { status: 401 });
  }

  const { topic, shop } = webhook;
  console.log(`[COMPLIANCE] ${topic} received for ${shop}`);

  if (topic === "SHOP_REDACT") {
    try {
      await deleteShopData(db, shop);
    } catch (err) {
      console.error("SHOP_REDACT cleanup failed:", err);
      // A retryable response ensures Shopify does not treat a failed cleanup as complete.
      return new Response("Cleanup failed", { status: 500 });
    }
  }

  // The app does not store customer-level data, so customer requests only need acknowledgement.
  return new Response("OK", { status: 200 });
};

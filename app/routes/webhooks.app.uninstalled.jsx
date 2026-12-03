import { authenticate } from "../shopify.server";
import db from "../db.server";
import { deleteShopData } from "../compliance.server.js";

export const action = async ({ request }) => {
  const { shop, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // Fully remove all shop data from our database on uninstall.
  // Webhook requests can trigger multiple times; these deletes are idempotent.
  try {
    await deleteShopData(db, shop);
  } catch (err) {
    // If tables were already cleared or the DB is temporarily unavailable,
    // don't fail the uninstall webhook.
    console.error("Uninstall cleanup error:", err);
  }

  return new Response();
};

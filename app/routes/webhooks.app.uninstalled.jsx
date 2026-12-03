import { authenticate } from "../shopify.server";
import db from "../db.server";
import { deleteShopSessions } from "../compliance.server.js";

export const action = async ({ request }) => {
  const { shop, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // Revoke access on uninstall. Remaining shop data is erased by the shop/redact
  // compliance webhook (~48h later). Webhooks can repeat; the delete is idempotent.
  try {
    await deleteShopSessions(db, shop);
  } catch (err) {
    // If tables were already cleared or the DB is temporarily unavailable,
    // don't fail the uninstall webhook.
    console.error("Uninstall cleanup error:", err);
  }

  return new Response();
};

// The Get started page was merged into the dashboard's setup checklist.
// Keep the URL working for old links and bookmarks.
import { redirect } from "react-router";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  await authenticate.admin(request);
  const url = new URL(request.url);
  throw redirect(`/app${url.search}`);
};

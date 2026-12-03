export async function loader() {
  return Response.json(
    { ok: true, service: "ai-seo-assistant", timestamp: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

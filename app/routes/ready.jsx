import Redis from "ioredis";
import prisma from "../db.server.js";

async function within(promise, milliseconds, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timeout`)), milliseconds); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function loader() {
  const checks = { database: false, redis: false };
  let redis;
  try {
    await within(prisma.$queryRaw`SELECT 1`, 3000, "database");
    checks.database = true;

    if (!process.env.REDIS_URL) throw new Error("REDIS_URL is not configured");
    redis = new Redis(process.env.REDIS_URL, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      connectTimeout: 2500,
    });
    // Readiness reports the failure through its response; avoid an unhandled
    // ioredis event adding a second noisy error to production logs.
    redis.on("error", () => {});
    await within(redis.connect(), 3000, "redis connect");
    await within(redis.ping(), 2000, "redis ping");
    checks.redis = true;
  } catch {
    return Response.json(
      { ok: false, checks, timestamp: new Date().toISOString() },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    if (redis) redis.disconnect();
  }

  return Response.json(
    { ok: true, checks, timestamp: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

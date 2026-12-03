import "dotenv/config";
import Redis from "ioredis";

const url = process.env.DEV_REDIS_URL || "redis://127.0.0.1:6379";
const redis = new Redis(url, {
  lazyConnect: true,
  enableOfflineQueue: false,
  maxRetriesPerRequest: 0,
  connectTimeout: 3000,
});
redis.on("error", () => {});

try {
  await redis.connect();
  const response = await redis.ping();
  if (response !== "PONG") throw new Error(`Unexpected Redis response: ${response}`);
  const parsed = new URL(url);
  console.log(`Redis connection succeeded (${parsed.hostname}:${parsed.port || "6379"}).`);
} catch (error) {
  const message = /WRONGPASS/i.test(String(error?.message || ""))
    ? "Redis authentication failed. Refresh the username/password in DEV_REDIS_URL."
    : String(error?.message || error || "Redis connection failed");
  console.error(message);
  process.exitCode = 1;
} finally {
  redis.disconnect();
}

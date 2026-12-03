#!/usr/bin/env node
import { spawn, execSync } from "node:child_process";
import "dotenv/config";

const devRedisUrl = process.env.DEV_REDIS_URL || "redis://127.0.0.1:6379";
// `.env` may intentionally describe the production deployment. Local `dev`
// must still run in development mode and keep development dependencies active.
const childEnv = {
  ...process.env,
  NODE_ENV: "development",
  REDIS_URL: devRedisUrl,
};

function spawnProc(name, cmd, args) {
  const p = spawn(cmd, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: childEnv,
  });
  p.on("exit", (code, signal) => {
    if (signal) {
      console.log(`[dev-with-worker] ${name} exited with signal ${signal}`);
    } else {
      console.log(`[dev-with-worker] ${name} exited with code ${code}`);
    }
    // If either exits, shut down the other.
    shutdown(code ?? 0);
  });
  return p;
}

let shuttingDown = false;
let procs = [];

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const p of procs) {
    try {
      if (!p.killed) p.kill("SIGTERM");
    } catch {}
  }
  // Give a moment then hard kill if needed
  setTimeout(() => {
    for (const p of procs) {
      try {
        if (!p.killed) p.kill("SIGKILL");
      } catch {}
    }
    process.exit(code);
  }, 1500);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

// Generate the local Prisma client without mutating whichever database is
// configured in .env. Schema migrations are always an explicit operation.
try {
  console.log("[dev-with-worker] Generating Prisma client...");
  execSync("npx prisma generate", { stdio: "inherit", env: childEnv });
} catch (e) {
  console.error("[dev-with-worker] Prisma setup failed. Fix the error above and re-run.");
  process.exit(1);
}

console.log(`[dev-with-worker] Starting web + worker with local Redis (${new URL(devRedisUrl).hostname})...`);
// Forward optional Shopify CLI flags, e.g. `npm run dev -- --reset`.
const web = spawnProc("web", "shopify", ["app", "dev", ...process.argv.slice(2)]);
const worker = spawnProc("worker", "npm", ["run", "worker"]);
procs = [web, worker];

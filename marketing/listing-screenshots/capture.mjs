// Renders each listing scene with headless Chrome at 1600x900 into ./output.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

// Chrome must run asynchronously: a blocking spawn would freeze the Vite server living in this process.
const run = promisify(execFile);
const here = fileURLToPath(new URL(".", import.meta.url));
const chrome = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const scenes = ["feature", "audit", "alt", "review", "automation", "quickwin"];
const outDir = `${here}output`;
mkdirSync(outDir, { recursive: true });

const server = await createServer({ configFile: `${here}vite.config.mjs` });
await server.listen();
try {
  // Warm up Vite's dependency pre-bundling so the first Chrome capture does not time out.
  for (const scene of scenes) await fetch(`http://127.0.0.1:5199/?scene=${scene}`);
  await fetch("http://127.0.0.1:5199/src/main.jsx");
  await new Promise((resolve) => setTimeout(resolve, 3000));
  for (const [index, scene] of scenes.entries()) {
    const file = `${outDir}/${String(index).padStart(2, "0")}-${scene}.png`;
    // A throwaway profile keeps headless Chrome separate from any Chrome window that is already open.
    const profile = mkdtempSync(`${tmpdir()}/ai-seo-shots-`);
    await run(chrome, [
      `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
      "--window-size=1600,900", "--virtual-time-budget=8000", `--screenshot=${file}`,
      `http://127.0.0.1:5199/?scene=${scene}`,
    ], { timeout: 120_000 });
    rmSync(profile, { recursive: true, force: true });
    console.log("wrote", file);
  }
} finally {
  await server.close();
}

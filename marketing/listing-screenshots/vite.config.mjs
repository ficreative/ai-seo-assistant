// Standalone Vite app that renders App Store listing screenshots from the app's real Polaris components.
// Run: npm run listing:screenshots
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  server: { port: 5199, strictPort: true, host: "127.0.0.1" },
  logLevel: "warn",
});

import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

function hostnameFrom(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    return new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
  } catch {
    return "";
  }
}

function urlFrom(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    return new URL(raw.includes("://") ? raw : `https://${raw}`).origin;
  } catch {
    return "";
  }
}

// Shopify CLI exposes the exact tunnel hostname through HOST while starting
// Vite. Capture it before deleting HOST (Vite otherwise treats HOST as its
// bind address). Keep the allowlist exact instead of opening every Cloudflare
// tunnel hostname.
const cliAppUrl = urlFrom(process.env.HOST);
const cliHost = hostnameFrom(cliAppUrl);
delete process.env.HOST;

const tunnelHost = cliHost && !["localhost", "127.0.0.1", "0.0.0.0"].includes(cliHost)
  ? cliHost
  : "";
if (tunnelHost && cliAppUrl) {
  // The authentication bounce page and OAuth callbacks must return to the
  // active development tunnel, not the production URL stored in .env.
  process.env.SHOPIFY_APP_URL = cliAppUrl;
}

const configuredHost = hostnameFrom(process.env.SHOPIFY_APP_URL) || "localhost";
const host = tunnelHost || configuredHost;
const allowedHosts = [...new Set([configuredHost, tunnelHost].filter(Boolean))];

let hmrConfig;
if (host === "localhost") {
  hmrConfig = {
    protocol: "ws",
    host: "localhost",
    port: 64999,
    clientPort: 64999,
  };
} else {
  hmrConfig = {
    protocol: "wss",
    host,
    port: parseInt(process.env.FRONTEND_PORT) || 8002,
    clientPort: 443,
  };
}

export default defineConfig({
  server: {
    allowedHosts,
    cors: { preflightContinue: true },
    port: Number(process.env.PORT || 3000),
    hmr: hmrConfig,
    fs: { allow: ["app", "node_modules"] },
  },

  // "dispatcher.useContext" hatası çoğunlukla dev ortamında birden fazla React
  // kopyası bundle edildiğinde (özellikle SSR + optimizeDeps) ortaya çıkar.
  // Tek React kopyasını zorlamak için dedupe + SSR noExternal + optimizeDeps ekliyoruz.
  resolve: {
    tsconfigPaths: true,
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "@shopify/app-bridge-react",
      "@shopify/polaris",
    ],
  },

  ssr: {
    noExternal: [
      "@shopify/app-bridge",
      "@shopify/app-bridge-react",
      "@shopify/polaris",
      "@shopify/polaris-icons",
      "@shopify/shopify-app-react-router",
    ],
  },

  optimizeDeps: {
    include: ["react", "react-dom", "@shopify/app-bridge-react", "@shopify/polaris"],
  },

  // reactRouter() bazı sürümlerde tek plugin döndürür; spread kullanmak patlatabilir.
  plugins: [reactRouter()],

  build: {
    assetsInlineLimit: 0,
  },
});

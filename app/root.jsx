// app/root.jsx
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  Link as RouterLink,
  useLocation,
} from "react-router";
import { useRef } from "react";
import { AppProvider } from "@shopify/polaris";
import polarisStylesUrl from "@shopify/polaris/build/esm/styles.css?url";
import enTranslations from "@shopify/polaris/locales/en.json";
import trTranslations from "@shopify/polaris/locales/tr.json";

export const links = () => ([
  { rel: "preconnect", href: "https://cdn.shopify.com/" },
  { rel: "stylesheet", href: "https://cdn.shopify.com/static/fonts/inter/v4/styles.css" },
  { rel: "stylesheet", href: polarisStylesUrl },
]);

function PolarisRouterLink({ url, children, external, ...rest }) {
  if (external) {
    return (
      <a href={url} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <RouterLink to={url} {...rest}>
      {children}
    </RouterLink>
  );
}

// Shopify passes the merchant's admin language as `?locale=`. Some in-app navigations drop the
// parameter, so the last language we saw is kept for the rest of the session.
function useAdminLanguage() {
  const { search } = useLocation();
  const last = useRef("en");
  const fromUrl = new URLSearchParams(search).get("locale");
  if (fromUrl) last.current = String(fromUrl).toLowerCase().startsWith("tr") ? "tr" : "en";
  return last.current;
}

export default function Root() {
  const language = useAdminLanguage();
  return (
    <html lang={language}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <AppProvider i18n={language === "tr" ? trTranslations : enTranslations} linkComponent={PolarisRouterLink}>
          <Outlet />
        </AppProvider>

        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
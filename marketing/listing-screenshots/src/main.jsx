import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";
import "@shopify/polaris/build/esm/styles.css";
import enTranslations from "@shopify/polaris/locales/en.json";
import {
  AppProvider, Badge, Banner, BlockStack, Box, Button, Card, Checkbox, Divider, InlineGrid, InlineStack, ProgressBar, Text, Thumbnail,
} from "@shopify/polaris";

import { QuickWinCard } from "../../../app/components/quick-win-card.jsx";
import { AutomationCard } from "../../../app/components/automation-card.jsx";
import { bag, blanket, bottle, jacket, pourover, socks } from "./illustrations.js";

const INK = "#10231C";
const ACCENT = "#0E7A55";

// ---------- layout ----------
function AppWindow({ title, children, width = 1000 }) {
  return (
    <div style={{ width, background: "#F1F2F4", borderRadius: 18, boxShadow: "0 30px 70px rgba(16,35,28,.18), 0 2px 6px rgba(16,35,28,.08)", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 22px", background: "#fff", borderBottom: "1px solid #E3E5E8" }}>
        <div style={{ width: 26, height: 26, borderRadius: 7, background: `linear-gradient(135deg, ${ACCENT}, #0B5A40)`, display: "grid", placeItems: "center", color: "#fff", fontWeight: 700, fontSize: 12, fontFamily: "Inter, -apple-system, sans-serif" }}>AI</div>
        <span style={{ fontWeight: 600, fontSize: 14, color: "#303030", fontFamily: "Inter, -apple-system, sans-serif" }}>AI SEO Assistant</span>
        <span style={{ color: "#8A8A8A", fontSize: 14, fontFamily: "Inter, -apple-system, sans-serif" }}>/ {title}</span>
      </div>
      <div style={{ padding: 24 }}>{children}</div>
    </div>
  );
}

function Shot({ eyebrow, headline, body, children }) {
  return (
    <div style={{ width: 1600, height: 900, boxSizing: "border-box", padding: "0 64px", display: "flex", alignItems: "center", gap: 56, background: "linear-gradient(135deg, #F4F8F5 0%, #E6F0EA 55%, #DCEBE3 100%)", fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif" }}>
      <div style={{ width: 440, flexShrink: 0 }}>
        <div style={{ color: ACCENT, fontWeight: 700, fontSize: 18, letterSpacing: ".04em", textTransform: "uppercase", marginBottom: 18 }}>{eyebrow}</div>
        <div style={{ color: INK, fontWeight: 750, fontSize: 50, lineHeight: 1.08, letterSpacing: "-.02em", marginBottom: 22 }}>{headline}</div>
        <div style={{ color: "#3D5249", fontSize: 22, lineHeight: 1.45 }}>{body}</div>
      </div>
      <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>{children}</div>
    </div>
  );
}

// ---------- demo data (fictional outdoor store) ----------
const rows = [
  { title: "Merino Wool Trail Socks", img: socks, score: 40, issues: ["Meta title missing", "Meta description missing"] },
  { title: "Insulated Steel Bottle 750 ml", img: bottle, score: 55, issues: ["Meta description missing", "2 images missing ALT"] },
  { title: "Packable Rain Jacket", img: jacket, score: 70, issues: ["Meta title shorter than 30 characters"] },
  { title: "Canvas Weekender Bag", img: bag, score: 75, issues: ["Meta description duplicated"] },
  { title: "Ceramic Pour-Over Set", img: pourover, score: 95, issues: [] },
  { title: "Linen Throw Blanket", img: blanket, score: 100, issues: [] },
];
const tone = (score) => (score >= 85 ? "success" : score >= 60 ? "warning" : "critical");

// ---------- scenes ----------
function AuditScene() {
  const kpis = [["Average SEO score", "64/100"], ["Healthy", "41"], ["Needs work", "73"], ["Critical", "18"]];
  return (
    <Shot eyebrow="SEO audit" headline="See which products hold your SEO back" body="Every product gets a score with the exact issues to fix: missing meta tags, duplicates and images without ALT text.">
      <AppWindow title="SEO Audit">
        <BlockStack gap="400">
          <InlineGrid columns={4} gap="300">
            {kpis.map(([label, value]) => (
              <Card key={label}><BlockStack gap="100"><Text as="p" tone="subdued">{label}</Text><Text as="p" variant="headingXl">{value}</Text></BlockStack></Card>
            ))}
          </InlineGrid>
          <Card padding="0">
            <Box padding="400"><InlineStack align="space-between"><Text as="h2" variant="headingMd">132 products scanned</Text><Button variant="primary">Improve 4 selected</Button></InlineStack></Box>
            <Divider />
            {rows.map((row, index) => (
              <Box key={row.title} padding="300" paddingInline="400" borderBlockEndWidth={index < rows.length - 1 ? "025" : "0"} borderColor="border">
                <InlineStack gap="400" blockAlign="center" wrap={false}>
                  <Checkbox label="" labelHidden checked={row.score < 85} onChange={() => {}} />
                  <Thumbnail source={row.img} alt={row.title} size="small" />
                  <div style={{ flex: 1 }}>
                    <BlockStack gap="100">
                      <Text as="p" fontWeight="semibold">{row.title}</Text>
                      <InlineStack gap="150">{row.issues.length ? row.issues.map((issue) => <Badge key={issue} tone="attention">{issue}</Badge>) : <Badge tone="success">No issues</Badge>}</InlineStack>
                    </BlockStack>
                  </div>
                  <Badge tone={tone(row.score)} size="large">{`${row.score}/100`}</Badge>
                </InlineStack>
              </Box>
            ))}
          </Card>
        </BlockStack>
      </AppWindow>
    </Shot>
  );
}

function AltScene() {
  const others = [
    { img: socks, alt: "Merino wool trail socks in brown with cream stripes for hiking" },
    { img: jacket, alt: "Packable rain jacket in burnt orange with full front zip" },
  ];
  return (
    <Shot eyebrow="Image ALT text" headline="ALT text written from the actual photo" body="AI image analysis describes what is really in each product image, in the language you choose, for accessibility and image search.">
      <AppWindow title="SEO Tools · Images">
        <BlockStack gap="400">
          <Card>
            <InlineStack gap="500" wrap={false} blockAlign="center">
              <img src={bottle} alt="" width={260} height={260} style={{ borderRadius: 14, display: "block" }} />
              <BlockStack gap="400">
                <InlineStack gap="200"><Text as="h2" variant="headingLg">Insulated Steel Bottle 750 ml</Text><Badge tone="info">AI image analysis</Badge></InlineStack>
                <BlockStack gap="100">
                  <Text as="p" tone="subdued">Current ALT text</Text>
                  <Box padding="300" background="bg-surface-critical" borderRadius="200"><Text as="p" tone="critical">Missing</Text></Box>
                </BlockStack>
                <BlockStack gap="100">
                  <Text as="p" tone="subdued">Suggested ALT text</Text>
                  <Box padding="300" background="bg-surface-success" borderRadius="200"><Text as="p" fontWeight="medium">Insulated steel water bottle 750 ml in forest green with a bamboo lid</Text></Box>
                </BlockStack>
                <InlineStack gap="200"><Button variant="primary">Apply ALT text</Button><Button>Edit</Button></InlineStack>
              </BlockStack>
            </InlineStack>
          </Card>
          <Card>
            <BlockStack gap="300">
              <Text as="h3" variant="headingSm">Also ready for review</Text>
              {others.map((item) => (
                <InlineStack key={item.alt} gap="300" blockAlign="center" wrap={false}>
                  <Thumbnail source={item.img} alt="" size="small" />
                  <Text as="p">{item.alt}</Text>
                </InlineStack>
              ))}
            </BlockStack>
          </Card>
        </BlockStack>
      </AppWindow>
    </Shot>
  );
}

function ReviewScene() {
  const items = [
    { product: "Merino Wool Trail Socks", field: "Meta title", before: "", after: "Merino Wool Trail Socks for Hiking | Northwind Outdoor" },
    { product: "Merino Wool Trail Socks", field: "Meta description", before: "", after: "Soft merino wool hiking socks with cushioned soles that keep feet dry on long trails. Available in three sizes." },
    { product: "Insulated Steel Bottle 750 ml", field: "Meta description", before: "", after: "Double-wall steel bottle that keeps drinks cold for 24 hours. Leak-proof bamboo lid that fits car cup holders." },
  ];
  return (
    <Shot eyebrow="Review first" headline="Nothing goes live until you approve it" body="Compare current and suggested text side by side, edit anything, publish in bulk and undo the last publish in one click.">
      <AppWindow title="Generation details">
        <BlockStack gap="400">
          <Card>
            <BlockStack gap="300">
              <InlineStack align="space-between" blockAlign="center">
                <InlineStack gap="200" blockAlign="center"><Text as="h2" variant="headingMd">Product SEO</Text><Badge tone="success">Generated</Badge></InlineStack>
                <InlineStack gap="200"><Button>Undo last publish</Button><Button variant="primary">Apply 3 changes</Button></InlineStack>
              </InlineStack>
              <ProgressBar progress={100} tone="success" size="small" />
              <Text as="p" tone="subdued">3 of 3 suggestions ready · 0 failed</Text>
            </BlockStack>
          </Card>
          {items.map((item) => (
            <Card key={item.field + item.product}>
              <BlockStack gap="200">
                <InlineStack gap="200" blockAlign="center"><Checkbox label="" labelHidden checked onChange={() => {}} /><Text as="p" fontWeight="semibold">{item.product}</Text><Badge>{item.field}</Badge></InlineStack>
                <InlineGrid columns={2} gap="300">
                  <Box padding="300" background="bg-surface-secondary" borderRadius="200"><BlockStack gap="100"><Text as="p" variant="bodySm" tone="subdued">Current</Text><Text as="p" tone="critical">{item.before || "Missing"}</Text></BlockStack></Box>
                  <Box padding="300" background="bg-surface-success" borderRadius="200"><BlockStack gap="100"><Text as="p" variant="bodySm" tone="subdued">{`Suggested · ${item.after.length} characters`}</Text><Text as="p">{item.after}</Text></BlockStack></Box>
                </InlineGrid>
              </BlockStack>
            </Card>
          ))}
        </BlockStack>
      </AppWindow>
    </Shot>
  );
}

function AutomationScene() {
  const runs = [
    ["Canvas Weekender Bag", "Meta description + 3 ALT texts", "Published"],
    ["Trail Running Cap", "Meta title + description", "Published"],
    ["Down Camping Quilt", "Meta title + 2 ALT texts", "Published"],
  ];
  return (
    <Shot eyebrow="Automatic mode" headline="New products are optimized for you" body="When you add or update a product, missing meta tags and ALT text are filled in the background. Text you wrote is never changed.">
      <AppWindow title="Settings">
        <BlockStack gap="400">
          <AutomationCard
            isPro
            isTurkish={false}
            automation={{ mode: "publish", includeAlt: true, lastRunAt: "2026-12-03T14:30:00Z", stats: { generated: 46, published: 46 } }}
          />
          <Card>
            <BlockStack gap="300">
              <Text as="h3" variant="headingSm">Latest automatic runs</Text>
              {runs.map(([product, what, status]) => (
                <InlineStack key={product} align="space-between" blockAlign="center">
                  <BlockStack gap="050"><Text as="p" fontWeight="semibold">{product}</Text><Text as="p" variant="bodySm" tone="subdued">{what}</Text></BlockStack>
                  <Badge tone="success">{status}</Badge>
                </InlineStack>
              ))}
            </BlockStack>
          </Card>
        </BlockStack>
      </AppWindow>
    </Shot>
  );
}

function QuickWinScene() {
  // isPro hides the free-credit note: listing screenshots must not show pricing.
  const quickWin = {
    isPro: true,
    freeLimit: 10,
    products: [
      { id: "gid://shopify/Product/1", title: "Merino Wool Trail Socks", score: 40, metaTitle: "", metaDescription: "" },
      { id: "gid://shopify/Product/2", title: "Insulated Steel Bottle 750 ml", score: 55, metaTitle: "Insulated Steel Bottle 750 ml", metaDescription: "" },
      { id: "gid://shopify/Product/3", title: "Packable Rain Jacket", score: 70, metaTitle: "Rain Jacket", metaDescription: "Lightweight packable rain jacket for travel and hiking." },
    ],
  };
  return (
    <Shot eyebrow="Get started" headline="Your first improvement in a minute" body="Right after install the app finds your weakest products and drafts better metadata for them in one click.">
      <AppWindow title="Home">
        <BlockStack gap="400">
          <QuickWinCard quickWin={quickWin} isTurkish={false} />
          <InlineGrid columns={3} gap="300">
            {[["SEO health", "64/100"], ["Products checked", "132"], ["Ready to improve", "91"]].map(([label, value]) => (
              <Card key={label}><BlockStack gap="100"><Text as="p" tone="subdued">{label}</Text><Text as="p" variant="headingXl">{value}</Text></BlockStack></Card>
            ))}
          </InlineGrid>
        </BlockStack>
      </AppWindow>
    </Shot>
  );
}

function FeatureScene() {
  const chip = (label, content, extra) => (
    <div style={{ background: "#fff", borderRadius: 16, padding: "18px 22px", boxShadow: "0 18px 40px rgba(0,0,0,.25)", width: 420, ...extra }}>
      <div style={{ color: "#6B7A73", fontSize: 15, marginBottom: 6 }}>{label}</div>
      <div style={{ color: INK, fontSize: 19, fontWeight: 600, lineHeight: 1.35 }}>{content}</div>
    </div>
  );
  return (
    <div style={{ width: 1600, height: 900, background: "#0D3B2C", display: "flex", alignItems: "center", padding: "0 110px", boxSizing: "border-box", gap: 70, fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif" }}>
      <div style={{ flex: 1 }}>
        <div style={{ color: "#fff", fontSize: 78, fontWeight: 760, lineHeight: 1.04, letterSpacing: "-.025em" }}>Every product,<br />search-ready.</div>
        <div style={{ color: "#B9D8CA", fontSize: 27, lineHeight: 1.4, marginTop: 28, maxWidth: 600 }}>AI fills the SEO gaps in your catalog. You approve, or let automatic mode handle new products.</div>
      </div>
      <div style={{ position: "relative", width: 560, height: 560 }}>
        <div style={{ position: "absolute", left: 90, top: 40, width: 380, height: 380, borderRadius: 28, overflow: "hidden", boxShadow: "0 30px 60px rgba(0,0,0,.35)" }}><img src={bottle} alt="" width={380} height={380} /></div>
        {chip("ALT text", "Insulated steel water bottle 750 ml in forest green with a bamboo lid", { position: "absolute", left: -40, top: 330 })}
        {chip("Meta title", "Insulated Steel Bottle 750 ml | Northwind Outdoor", { position: "absolute", right: -60, top: 0, width: 340 })}
      </div>
    </div>
  );
}

const SCENES = { audit: AuditScene, alt: AltScene, review: ReviewScene, automation: AutomationScene, quickwin: QuickWinScene, feature: FeatureScene };
const Scene = SCENES[new URLSearchParams(window.location.search).get("scene")] || AuditScene;

const router = createMemoryRouter([{ path: "/", element: <Scene />, action: () => null }]);

createRoot(document.getElementById("root")).render(
  <AppProvider i18n={enTranslations}>
    <RouterProvider router={router} />
  </AppProvider>,
);

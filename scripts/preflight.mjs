import "dotenv/config";

const required = [
  "DATABASE_URL",
  "REDIS_URL",
  "SHOPIFY_API_KEY",
  "SHOPIFY_API_SECRET",
  "SHOPIFY_APP_URL",
  "SCOPES",
  "OPENAI_API_KEY",
];

const missing = required.filter((name) => !String(process.env[name] || "").trim());
const problems = missing.map((name) => `${name} is missing`);

for (const name of ["DATABASE_URL", "REDIS_URL", "SHOPIFY_APP_URL"]) {
  const value = String(process.env[name] || "").trim();
  if (!value) continue;
  try {
    const url = new URL(value);
    if (name === "SHOPIFY_APP_URL" && process.env.NODE_ENV === "production" && url.protocol !== "https:") {
      problems.push("SHOPIFY_APP_URL must use HTTPS in production");
    }
  } catch {
    problems.push(`${name} is not a valid URL`);
  }
}

if (String(process.env.NODE_ENV || "") === "production") {
  for (const name of ["PRIVACY_URL", "TERMS_URL", "SUPPORT_URL"]) {
    if (!String(process.env[name] || "").trim()) problems.push(`${name} is missing in production`);
  }
}

if (problems.length) {
  console.error("Preflight failed:");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log("Preflight passed: required configuration is present and structurally valid.");

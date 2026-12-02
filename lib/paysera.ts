import "server-only";

import { WebToPayClient } from "paysera-webtopay";

function getRequiredEnv(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing ${name}.`);
  }

  return value;
}

export function getPublicBaseUrl() {
  const url = new URL(process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NODE_ENV === "production" ? "https://www.lalu.lv" : "http://localhost:3000"));
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      (process.env.NODE_ENV === "production" && url.protocol !== "https:")) {
    throw new Error("Invalid payment site URL.");
  }
  return url.origin;
}

export function getPayseraClient() {
  const projectId = Number(getRequiredEnv("PAYSERA_PROJECT_ID"));
  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    throw new Error("Invalid PAYSERA_PROJECT_ID.");
  }
  return new WebToPayClient({
    projectId,
    password: getRequiredEnv("PAYSERA_PROJECT_PASSWORD"),
    // Checkout Classic uses the normal endpoint for both test and live payments.
    sandbox: false,
  });
}

export function getPayseraTestFlag(): 0 | 1 {
  // Live payments require an explicit opt-in; honor the old test setting too.
  return process.env.PAYSERA_TEST_PAYMENT === "false" &&
    process.env.PAYSERA_SANDBOX !== "true" ? 0 : 1;
}

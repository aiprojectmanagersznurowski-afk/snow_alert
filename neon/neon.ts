import { defineConfig } from "@neon/config/v1";

// Sekrety pochodzą z GitHub Actions (.github/workflows/neon.yml). Pusty sekret nie kasuje wartości wgranej wcześniej.
const env = (...nazwy: string[]) =>
  Object.fromEntries(nazwy.map((n) => [n, { value: process.env[n] || undefined, required: false, onUndefined: "skip" } as const]));
const PLATNOSCI = ["PLATNOSCI", "PLATNOSCI_TESTERZY"];
const SMS = ["SMSAPI_TOKEN", "SMSAPI_NADAWCA", "SMSAPI_TEST", "STRONA_URL"];

export default defineConfig({
  functions: {
    api: { name: "Konta", source: "./api.ts", env: env("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "STRIPE_KLUCZ", "STRIPE_WEBHOOK", ...PLATNOSCI, ...SMS) },
    wyslij: { name: "Codzienne alerty SMS", source: "./wyslij.ts", env: env("LIMIT_SMS_DZIENNIE", ...PLATNOSCI, ...SMS) },
  },
  triggers: {
    // 17:30 w Polsce to 15:30 UTC latem i 16:30 UTC zimą; funkcja sama pomija niewłaściwą godzinę.
    "alerty-sms": { type: "schedule", function: "wyslij", cron: "30 15,16 * * *" },
  },
});

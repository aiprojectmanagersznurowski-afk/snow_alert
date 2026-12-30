import { createHash, createHmac, randomBytes } from "node:crypto";
import pg from "pg";
import { polski } from "./logika.ts";

export const STRONA = process.env.STRONA_URL || "https://snowalert.pl/";
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
db.on("error", (e) => console.error("baza:", e.message)); // zerwane bezczynne połączenie nie może zatrzymać funkcji

/** Dzisiejsza data w Polsce, RRRR-MM-DD. */
export const dzisiaj = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
export const losowy = () => randomBytes(32).toString("base64url");
export const sha = (s: string) => createHash("sha256").update(s).digest("base64url");
/** Skrót kodu z SMS-a. Kluczem jest sekretny adres bazy, więc sam odczyt tabeli nie pozwala odgadnąć kodu. */
export const skrotKodu = (user: string, kod: string) => createHmac("sha256", process.env.DATABASE_URL!).update(`${user}:${kod}`).digest("hex");

export const smsGotowe = () => !!process.env.SMSAPI_TOKEN;
/** Wysyła SMS przez SMSAPI. Zwraca null albo opis błędu (bez numeru i treści). */
export async function sms(numer: string, tresc: string, idx: string): Promise<string | null> {
  if (!polski(numer)) return "numer spoza Polski";
  const b = new URLSearchParams({ to: numer, from: process.env.SMSAPI_NADAWCA || "Snow Alert", message: tresc, format: "json", encoding: "utf-8", normalize: "1", max_parts: "2", idx, check_idx: "1" });
  if (process.env.SMSAPI_TEST === "1") b.set("test", "1");
  try {
    const r = await fetch((process.env.SMSAPI_URL || "https://api.smsapi.pl") + "/sms.do", {
      method: "POST", headers: { Authorization: `Bearer ${process.env.SMSAPI_TOKEN}` }, body: b, signal: AbortSignal.timeout(15000),
    });
    const j = await r.json() as { error?: number };
    return r.ok && !j.error ? null : `SMSAPI ${j.error ?? r.status}`;
  } catch (e) {
    return `SMSAPI ${(e as Error).name}`;
  }
}

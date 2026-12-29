import { createClient } from "npm:@supabase/supabase-js@2.121.0";

export const STRONA = Deno.env.get("STRONA_URL") ?? "https://aiprojectmanagersznurowski-afk.github.io/snow_alert/";
export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")!)["default"], { auth: { persistSession: false } });
export const smsGotowe = () => !!Deno.env.get("SMSAPI_TOKEN");

/** Wysyła SMS przez SMSAPI. Zwraca null albo opis błędu (bez numeru i treści). */
export async function sms(numer: string, tresc: string, idx: string): Promise<string | null> {
  const b = new URLSearchParams({ to: numer, message: tresc, format: "json", encoding: "utf-8", normalize: "1", max_parts: "2", idx, check_idx: "1" });
  const nadawca = Deno.env.get("SMSAPI_NADAWCA");
  if (nadawca) b.set("from", nadawca);
  if (Deno.env.get("SMSAPI_TEST") === "1") b.set("test", "1");
  try {
    const r = await fetch((Deno.env.get("SMSAPI_URL") ?? "https://api.smsapi.pl") + "/sms.do", {
      method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("SMSAPI_TOKEN")}` }, body: b, signal: AbortSignal.timeout(15000),
    });
    const j = await r.json();
    return r.ok && !j.error ? null : `SMSAPI ${j.error ?? r.status}`;
  } catch (e) {
    return `SMSAPI ${(e as Error).name}`;
  }
}

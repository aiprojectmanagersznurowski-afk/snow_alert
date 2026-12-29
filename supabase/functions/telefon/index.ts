// Numer telefonu użytkownika: wysłanie kodu, potwierdzenie, usunięcie numeru i konta.
import { numer } from "../_shared/logika.ts";
import { admin, sms, smsGotowe } from "../_shared/uslugi.ts";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const odp = (wynik: string, status = 200) => Response.json({ wynik }, { status, headers: CORS });

async function skrot(user: string, kod: string) {
  const klucz = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SECRET_KEYS")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const h = await crypto.subtle.sign("HMAC", klucz, new TextEncoder().encode(user + ":" + kod));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return odp("blad", 405);
  const db = admin(), token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return odp("zaloguj", 401);
  const c = await req.json().catch(() => ({}));

  if (c.akcja === "wyslij") {
    const nr = numer(c.numer ?? "");
    if (!nr) return odp("numer", 400);
    if (!smsGotowe()) return odp("niedostepne", 503);
    const kod = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
    const { data, error } = await db.rpc("zamow_kod", { p_user: user.id, p_numer: nr, p_skrot: await skrot(user.id, kod) });
    if (error) return console.error(error.message), odp("blad", 500);
    if (data !== "ok") return odp(data, 429);
    const e = await sms(nr, c.jezyk === "en" ? `Snow Alert: your code is ${kod}. It is valid for 10 minutes.` : `Snow Alert: Twoj kod to ${kod}. Jest wazny 10 minut.`, "kod-" + crypto.randomUUID().slice(0, 18));
    return e ? (console.error(e), odp("niedostepne", 502)) : odp("ok");
  }
  if (c.akcja === "potwierdz") {
    if (!/^\d{6}$/.test(c.kod ?? "")) return odp("kod", 400);
    const { data, error } = await db.rpc("potwierdz_kod", { p_user: user.id, p_skrot: await skrot(user.id, c.kod) });
    if (error) return console.error(error.message), odp("blad", 500);
    return data ? odp("ok") : odp("kod", 400);
  }
  if (c.akcja === "usun_numer") {
    const a = await db.from("ustawienia").update({ sms: false }).eq("user_id", user.id);
    const b = await db.from("telefony").delete().eq("user_id", user.id);
    return a.error || b.error ? odp("blad", 500) : odp("ok");
  }
  if (c.akcja === "usun_konto") {
    const { error } = await db.auth.admin.deleteUser(user.id);
    return error ? odp("blad", 500) : odp("ok");
  }
  return odp("blad", 400);
});

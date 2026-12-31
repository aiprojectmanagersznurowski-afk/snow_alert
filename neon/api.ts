// Konto użytkownika: logowanie przez Google, ustawienia alertów, numer telefonu, usunięcie konta.
// Własne sesje zamiast Neon Auth: strona i Neon mają różne domeny, a Safari blokuje ciasteczka między domenami.
import { randomInt } from "node:crypto";
import { numer } from "./logika.ts";
import { platne } from "./oferta.ts";
import { kup, oferta, powiadomienie } from "./platnosci.ts";
import { db, losowy, sha, skrotKodu, sms, smsGotowe, STRONA } from "./uslugi.ts";

const CORS = { "Access-Control-Allow-Origin": new URL(STRONA).origin, "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400", Vary: "Origin" };
const odp = (wynik: string, status = 200, dane = {}) => Response.json({ wynik, ...dane }, { status, headers: { ...CORS, "Cache-Control": "no-store" } });
const idz = (cel: string, ciastko: string) => new Response(null, { status: 302, headers: { Location: cel, "Set-Cookie": `__Host-snow=${ciastko}; Path=/; Secure; HttpOnly; SameSite=Lax`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
const G_AUTORYZACJA = process.env.GOOGLE_AUTORYZACJA_URL || "https://accounts.google.com/o/oauth2/v2/auth";
const G_TOKEN = process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token";
// Za własną domeną adres żądania ma nadal nazwę z Neon; prawdziwą podaje nagłówek, który Neon sam ustawia.
const powrot = (req: Request) => `https://${req.headers.get("x-forwarded-host") ?? new URL(req.url).host}/powrot`;

/** Krok 1: przeglądarka przychodzi ze skrótem swojego sekretu, a my odsyłamy ją do Google. */
function logowanie(req: Request, u: URL): Response {
  const wyzwanie = u.searchParams.get("wyzwanie") ?? "", jezyk = u.searchParams.get("jezyk") === "en" ? "en" : "pl";
  if (!/^[\w-]{43}$/.test(wyzwanie)) return new Response("Nieprawidłowy adres logowania.", { status: 400 });
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return new Response("Logowanie nie jest jeszcze włączone.", { status: 503 });
  const stan = losowy();
  const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: powrot(req), response_type: "code", scope: "openid email", state: stan, prompt: "select_account", hl: jezyk });
  return idz(`${G_AUTORYZACJA}?${q}`, `${stan}.${jezyk}.${wyzwanie}; Max-Age=600`);
}

/** Krok 2: Google odsyła z kodem. Strona dostaje jednorazowy kod wejścia, nigdy samą sesję. */
async function zGoogle(req: Request, u: URL): Promise<Response> {
  const c = /(?:^|;\s*)__Host-snow=([\w-]{43})\.(pl|en)\.([\w-]{43})(?:;|$)/.exec(req.headers.get("cookie") ?? "");
  const strona = STRONA + (c?.[2] === "en" ? "en/" : ""), usun = "; Max-Age=0";
  const kod = u.searchParams.get("code");
  if (!c || !kod || u.searchParams.get("state") !== c[1]) return idz(`${strona}?logowanie=blad`, usun);
  try {
    const r = await fetch(G_TOKEN, {
      method: "POST", signal: AbortSignal.timeout(15000),
      body: new URLSearchParams({ code: kod, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: powrot(req), grant_type: "authorization_code" }),
    });
    if (!r.ok) throw new Error(`Google ${r.status}`);
    // Token przychodzi wprost od Google po TLS, więc wystarczy sprawdzić jego pola (OpenID Connect Core, 3.1.3.7).
    const { id_token } = await r.json() as { id_token: string };
    const t = JSON.parse(Buffer.from(id_token.split(".")[1], "base64url").toString());
    if (t.aud !== process.env.GOOGLE_CLIENT_ID || !["https://accounts.google.com", "accounts.google.com"].includes(t.iss) || !(t.exp * 1000 > Date.now()) || !t.sub || !t.email) throw new Error("Google: nieprawidłowy token");
    const wejscie = losowy();
    const { rows: [k] } = await db.query("insert into konta (google, email) values ($1, $2) on conflict (google) do update set email = excluded.email returning id", [t.sub, t.email]);
    await db.query("insert into wejscia (skrot, user_id, wyzwanie) values ($1, $2, $3)", [sha(wejscie), k.id, c[3]]);
    return idz(`${strona}?code=${wejscie}`, usun);
  } catch (e) {
    console.error("logowanie:", (e as Error).message);
    return idz(`${strona}?logowanie=blad`, usun);
  }
}

/** Krok 3: strona wymienia kod wejścia i swój sekret na sesję. */
async function sesja(c: Record<string, unknown>): Promise<Response> {
  if (typeof c.kod !== "string" || typeof c.sekret !== "string") return odp("zaloguj", 401);
  const { rows: [w] } = await db.query("delete from wejscia where skrot = $1 returning user_id, wyzwanie, utworzono > now() - interval '2 minutes' as wazny", [sha(c.kod)]);
  if (!w?.wazny || w.wyzwanie !== sha(c.sekret)) return odp("zaloguj", 401);
  const token = losowy();
  await db.query("insert into sesje (skrot, user_id) values ($1, $2)", [sha(token), w.user_id]);
  return odp("ok", 200, { token });
}

async function akcja(req: Request): Promise<Response> {
  const c = await req.json().catch(() => null) as Record<string, any> | null;
  if (!c || typeof c !== "object") return odp("blad", 400);
  if (c.akcja === "sesja") return sesja(c);
  const skrot = sha((req.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
  const { rows: [user] } = await db.query("select k.id, k.email from sesje s join konta k on k.id = s.user_id where s.skrot = $1 and s.wygasa > now()", [skrot]);
  if (!user) return odp("zaloguj", 401);
  const jezyk = c.jezyk === "en" ? "en" : "pl";

  switch (c.akcja) {
    case "stan": {
      const { rows: [s] } = await db.query(`select (select numer from telefony where user_id = $1) as numer, (select to_jsonb(u) - 'user_id' from ustawienia u where user_id = $1) as ustawienia,
        (select coalesce(json_agg(h order by h.wyslano desc), '[]') from (select wyslano, osrodek, pora, array_agg(dzien::text order by dzien) as dni from wyslane where user_id = $1 group by 1, 2, 3 order by 1 desc limit 100) h) as historia`, [user.id]);
      return odp("ok", 200, { email: user.email, ...s, oferta: platne(user.email) ? await oferta(user.id, c.platnosc === true) : null });
    }
    case "kup": {
      if (!platne(user.email)) return odp("niedostepne", 503);
      if (c.regulamin !== true || c.od_razu !== true) return odp("zgody", 400);
      const { wynik, ...x } = await kup(user, jezyk);
      return odp(wynik, wynik === "ok" ? 200 : wynik === "niedostepne" ? 503 : 409, x);
    }
    case "zapisz": {
      const u = c.ustawienia ?? {};
      try {
        await db.query(`insert into ustawienia (user_id, jezyk, sms, kraje, miejsce, lat, lon, promien_km, min_dni, tylko_krzeslo, w_dzien, nocna)
          values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          on conflict (user_id) do update set (jezyk, sms, kraje, miejsce, lat, lon, promien_km, min_dni, tylko_krzeslo, w_dzien, nocna, zmieniono)
            = (excluded.jezyk, excluded.sms, excluded.kraje, excluded.miejsce, excluded.lat, excluded.lon, excluded.promien_km, excluded.min_dni, excluded.tylko_krzeslo, excluded.w_dzien, excluded.nocna, now())`,
          [user.id, jezyk, u.sms, u.kraje, u.miejsce, u.lat, u.lon, u.promien_km, u.min_dni, u.tylko_krzeslo, u.w_dzien, u.nocna]);
      } catch (e) {
        // Klasy 22 i 23: zły typ, zakres albo warunek tabeli, czyli błędne dane, a nie awaria.
        if (/^2[23]/.test((e as { code?: string }).code ?? "")) return odp("blad", 400);
        throw e;
      }
      return odp("ok");
    }
    case "wyslij": {
      const nr = numer(c.numer ?? "");
      if (!nr) return odp("numer", 400);
      if (!smsGotowe()) return odp("niedostepne", 503);
      const kod = String(randomInt(1000000)).padStart(6, "0");
      const { rows: [{ w }] } = await db.query("select zamow_kod($1, $2, $3) as w", [user.id, nr, skrotKodu(user.id, kod)]);
      if (w !== "ok") return odp(w, 429);
      const e = await sms(nr, jezyk === "en" ? `Snow Alert: your code is ${kod}. It is valid for 10 minutes.` : `Snow Alert: Twoj kod to ${kod}. Jest wazny 10 minut.`, "kod-" + losowy().slice(0, 18));
      return e ? (console.error(e), odp("niedostepne", 502)) : odp("ok");
    }
    case "potwierdz": {
      if (!/^\d{6}$/.test(String(c.kod))) return odp("kod", 400);
      const { rows: [{ w }] } = await db.query("select potwierdz_kod($1, $2, $3) as w", [user.id, skrotKodu(user.id, String(c.kod)), jezyk]);
      return w ? odp("ok") : odp("kod", 400);
    }
    case "usun_numer":
      await db.query("with u as (update ustawienia set sms = false where user_id = $1) delete from telefony where user_id = $1", [user.id]);
      return odp("ok");
    case "usun_konto":
      await db.query("delete from konta where id = $1", [user.id]);
      return odp("ok");
    case "wyloguj":
      await db.query("delete from sesje where skrot = $1", [skrot]);
      return odp("ok");
  }
  return odp("blad", 400);
}

export default {
  async fetch(req: Request): Promise<Response> {
    const u = new URL(req.url);
    try {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
      if (req.method === "GET" && u.pathname === "/logowanie") return logowanie(req, u);
      if (req.method === "GET" && u.pathname === "/powrot") return await zGoogle(req, u);
      if (req.method === "POST" && u.pathname === "/") return await akcja(req);
      if (req.method === "POST" && u.pathname === "/stripe") return await powiadomienie(req);
      return odp("blad", 404);
    } catch (e) {
      console.error("api:", (e as Error).message);
      return odp("blad", 500);
    }
  },
};

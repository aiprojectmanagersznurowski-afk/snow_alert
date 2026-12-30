// Funkcje Neon na prawdziwej, pustej bazie. Google, SMSAPI i strona są podstawione lokalnym serwerem.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const plik = (n: string) => readFileSync(new URL("../strona/" + n, import.meta.url), "utf8");
const smsy: Record<string, string>[] = [];
let profil: any = { sub: "g1", email: "test@example.com" }, prognoza: any, bladSms = false;
const serwer = createServer(async (req, res) => {
  let b = ""; for await (const c of req) b += c;
  const u = new URL(req.url!, "http://x"), json = (x: unknown) => res.end(typeof x === "string" ? x : JSON.stringify(x));
  if (u.pathname === "/token") return json({ id_token: "x." + Buffer.from(JSON.stringify({ aud: "klient", iss: "https://accounts.google.com", exp: Date.now() / 1000 + 60, ...profil })).toString("base64url") + ".x" });
  if (u.pathname === "/sms.do") { if (bladSms) return json({ error: 101 }); smsy.push(Object.fromEntries(new URLSearchParams(b))); return json({ count: 1 }); }
  if (u.pathname === "/prognoza.json") return json(prognoza);
  if (u.pathname === "/osrodki.json") return json(plik("osrodki.json"));
  res.statusCode = 404; res.end();
}).listen(0);
await new Promise((r) => serwer.once("listening", r));
const L = `http://localhost:${(serwer.address() as any).port}`;
Object.assign(process.env, { STRONA_URL: L + "/", GOOGLE_CLIENT_ID: "klient", GOOGLE_CLIENT_SECRET: "s", GOOGLE_TOKEN_URL: L + "/token", SMSAPI_URL: L, SMSAPI_TOKEN: "t" });
const api = (await import("../neon/api.ts")).default, wyslij = (await import("../neon/wyslij.ts")).default;
const { db } = await import("../neon/uslugi.ts");
await db.query(readFileSync(new URL("../neon/schemat.sql", import.meta.url), "utf8"));
after(async () => { await db.end(); serwer.close(); });

const A = "https://api.test/", sekret = "sekret", wyzwanie = createHash("sha256").update(sekret).digest("base64url");
const post = async (akcja: string, x = {}, token = "") => {
  const r = await api.fetch(new Request(A, { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ akcja, ...x }) }));
  return { status: r.status, ...(await r.json() as any) };
};
async function doGoogle(jezyk = "pl") {
  const r = await api.fetch(new Request(`${A}logowanie?jezyk=${jezyk}&wyzwanie=${wyzwanie}`));
  return { cel: new URL(r.headers.get("location")!), ciastko: r.headers.get("set-cookie")! };
}
async function kodWejscia(jezyk = "pl") {
  const { cel, ciastko } = await doGoogle(jezyk);
  const r = await api.fetch(new Request(`${A}powrot?code=g&state=${cel.searchParams.get("state")}`, { headers: { cookie: ciastko.split(";")[0] } }));
  return new URL(r.headers.get("location")!);
}
const zaloguj = async () => (await post("sesja", { kod: (await kodWejscia()).searchParams.get("code"), sekret })).token as string;
const ust = { sms: true, kraje: ["PL", "CZ"], miejsce: "Kraków", lat: 50.06, lon: 19.94, promien_km: 300, min_dni: 1, tylko_krzeslo: true, w_dzien: true, nocna: false };

test("logowanie przez Google", async () => {
  const { cel, ciastko } = await doGoogle();
  assert.equal(cel.origin, "https://accounts.google.com"); assert.equal(cel.searchParams.get("redirect_uri"), A + "powrot");
  assert.equal(cel.searchParams.get("scope"), "openid email"); assert.match(ciastko, /^__Host-snow=.*Secure; HttpOnly; SameSite=Lax/);
  const zly = await api.fetch(new Request(`${A}powrot?code=g&state=obcy`, { headers: { cookie: ciastko.split(";")[0] } }));
  assert.equal(zly.headers.get("location"), L + "/?logowanie=blad");
  assert.equal((await api.fetch(new Request(A + "logowanie?wyzwanie=x"))).status, 400);
  const wlasna = await api.fetch(new Request(`${A}logowanie?wyzwanie=${wyzwanie}`, { headers: { "x-forwarded-host": "api.snowalert.pl" } }));
  assert.equal(new URL(wlasna.headers.get("location")!).searchParams.get("redirect_uri"), "https://api.snowalert.pl/powrot");
  const w = await kodWejscia("en"), kod = w.searchParams.get("code");
  assert.equal(w.pathname, "/en/");
  assert.equal((await post("sesja", { kod, sekret: "inny" })).status, 401);
  assert.equal((await post("sesja", { kod, sekret })).status, 401); // nieudana próba zużywa kod
  const token = await zaloguj(); assert.match(token, /^[\w-]{43}$/);
  const s = await post("stan", {}, token);
  assert.deepEqual([s.email, s.numer, s.ustawienia], ["test@example.com", null, null]);
  assert.equal((await db.query("select count(*)::int as n from sesje where skrot = $1", [token])).rows[0].n, 0); // w bazie tylko skrót
  for (const t of ["", "x"]) assert.equal((await post("stan", {}, t)).status, 401);
  const dobry = profil;
  for (const p of [{ aud: "inny" }, { iss: "https://zly.example" }, { exp: 1 }]) { profil = { ...dobry, ...p }; assert.equal((await kodWejscia()).search, "?logowanie=blad"); }
  profil = dobry;
  await db.query("insert into wejscia values ($1, (select id from konta), $2, now() - interval '3 minutes')", [createHash("sha256").update("stary").digest("base64url"), wyzwanie]);
  assert.equal((await post("sesja", { kod: "stary", sekret })).status, 401);
  assert.equal((await post("wyloguj", {}, token)).wynik, "ok"); assert.equal((await post("stan", {}, token)).status, 401);
});

test("numer telefonu i ustawienia", async () => {
  const t = await zaloguj();
  assert.equal((await post("wyslij", { numer: "+1 202 555 0100" }, t)).wynik, "numer");
  assert.equal((await post("wyslij", { numer: "+420 601 234 567" }, t)).wynik, "numer");
  assert.equal((await post("wyslij", { numer: "601 234 567" }, t)).wynik, "ok");
  assert.equal((await post("wyslij", { numer: "601 234 567" }, t)).wynik, "czekaj");
  assert.equal(smsy.at(-1)!.from, "Snow Alert");
  const kod = /kod to (\d{6})/.exec(smsy.at(-1)!.message)![1];
  assert.equal((await post("potwierdz", { kod: kod === "000000" ? "000001" : "000000" }, t)).wynik, "kod");
  assert.equal((await post("potwierdz", { kod }, t)).wynik, "ok");
  let s = await post("stan", {}, t);
  assert.equal(s.numer, "48601234567"); assert.equal(s.ustawienia.sms, true); assert.equal("user_id" in s.ustawienia, false);
  assert.equal((await post("zapisz", { ustawienia: ust }, t)).wynik, "ok");
  s = await post("stan", {}, t); assert.deepEqual([s.ustawienia.miejsce, s.ustawienia.lat, s.ustawienia.promien_km], ["Kraków", 50.06, 300]);
  for (const x of [{ promien_km: 5 }, { min_dni: 9 }, { lat: null }, { kraje: ["XX"] }, { kraje: "PL" }, { sms: "co" }, { lat: 999 }]) assert.equal((await post("zapisz", { ustawienia: { ...ust, ...x } }, t)).status, 400, JSON.stringify(x));
  assert.equal((await post("zapisz", {}, t)).status, 400);
});

test("codzienna wysyłka", async () => {
  const dzien = (k: number) => new Date(Date.now() + k * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
  const dni = [1, 2, 3, 4, 5, 6, 7].map(dzien), P = [14, -3, 40, 30, 0, 1, 9, -5, 20, 0, 0, 1], j = [1, -3, 40, 30, 0, 0, 1, -5, 20, 0, 0, 1], Z = [0, 5, 90, 80, 5, 0, 0, 5, 80, 5, 0, 0];
  const o = JSON.parse(plik("osrodki.json")), ik = (n: string) => o.kolumny.indexOf(n);
  prognoza = { sprawdzono: new Date().toISOString(), dni, cele: [dni[1]], dane: o.osrodki.map((v: any[]) => [v[0], v[ik("country")] === "CZ" ? [Z, P, j, j, Z, Z, Z] : Array(7).fill(Z)]) };
  const godz = (h: number) => { const d = new Date(); d.setUTCMinutes(30, 0, 0); while (Number(d.toLocaleString("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", hour12: false })) !== h) d.setTime(d.getTime() - 36e5); return d; };
  // Zegar funkcji ustawiamy na chwilę po 17:30, żeby test działał o każdej porze.
  const teraz = Date.now, cel = godz(17); const roznica = teraz() - cel.getTime() - 60e3; Date.now = () => teraz() - roznica;
  prognoza.sprawdzono = new Date(Date.now()).toISOString();
  const wywolaj = async (d: Date, h: Record<string, string> = { "x-neon-trigger-invocation-id": "i" }) => {
    const r = await wyslij.fetch(new Request("https://w.test/", { method: "POST", headers: h, body: JSON.stringify({ data: { scheduled_at: d.toISOString() } }) }));
    return { status: r.status, ...(await r.json() as any) };
  };
  const przed = smsy.length;
  assert.equal((await wywolaj(cel, {})).status, 401);
  assert.equal((await wywolaj(new Date(cel.getTime() - 36e5))).wynik, "inna godzina");
  assert.equal((await wywolaj(new Date(cel.getTime() - 864e5))).wynik, "za późno");
  bladSms = true; assert.deepEqual(await wywolaj(cel), { status: 200, wynik: "ok", wyslane: 0, bledy: 1 }); bladSms = false;
  assert.equal(smsy.length, przed);
  assert.deepEqual(await wywolaj(cel), { status: 200, wynik: "ok", wyslane: 1, bledy: 0 }); // po błędzie SMS-a termin wraca do puli
  assert.deepEqual(await wywolaj(cel), { status: 200, wynik: "ok", wyslane: 0, bledy: 0 });
  assert.equal(smsy.length, przed + 1); assert.equal(smsy.at(-1)!.to, "48601234567");
  console.log(smsy.at(-1)!.message); assert.match(smsy.at(-1)!.message, /3 dni jazdy .*\?d=/);
  prognoza.sprawdzono = new Date(Date.now() - 14 * 36e5).toISOString(); assert.equal((await wywolaj(cel)).status, 503);
  Date.now = teraz;
});

test("usunięcie numeru i konta", async () => {
  const t = await zaloguj();
  assert.equal((await post("usun_numer", {}, t)).wynik, "ok");
  const s = await post("stan", {}, t); assert.deepEqual([s.numer, s.ustawienia.sms], [null, false]);
  assert.equal((await post("usun_konto", {}, t)).wynik, "ok"); assert.equal((await post("stan", {}, t)).status, 401);
  for (const x of ["konta", "sesje", "telefony", "ustawienia", "wyslane"]) assert.equal((await db.query(`select count(*)::int as n from ${x}`)).rows[0].n, 0, x);
  assert.equal((await db.query("select count(*)::int as n from kody")).rows[0].n, 1); // limity zostają
});

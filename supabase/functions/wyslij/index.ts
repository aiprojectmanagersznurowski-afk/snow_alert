// Codzienna wysyłka alertów. Wywołuje ją tylko harmonogram bazy, z hasłem z Vault.
import { alerty, type Osrodek, type Prognoza, tresc, type Ustawienia } from "../_shared/logika.ts";
import { admin, sms, smsGotowe, STRONA } from "../_shared/uslugi.ts";

const LIMIT = Number(Deno.env.get("LIMIT_SMS_DZIENNIE") ?? 200);
const plik = async (n: string) => {
  const r = await fetch(`${STRONA}${n}?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${n}: ${r.status}`);
  return r.json();
};

Deno.serve(async (req) => {
  const db = admin();
  const { data: wolno } = await db.rpc("sprawdz_haslo_wysylki", { p_haslo: req.headers.get("x-haslo") ?? "" });
  if (!wolno) return Response.json({ wynik: "brak dostępu" }, { status: 401 });
  if (!smsGotowe()) return Response.json({ wynik: "brak SMSAPI_TOKEN" }, { status: 503 });

  const [p, o, miasta]: [Prognoza, { kolumny: string[]; osrodki: unknown[][] }, Record<string, number[]>] =
    await Promise.all([plik("prognoza.json"), plik("osrodki.json"), plik("miasta.json")]);
  if (Date.now() - Date.parse(p.sprawdzono) > 13 * 3600e3) {
    console.error("Prognoza na stronie jest nieaktualna");
    return Response.json({ wynik: "stara prognoza" }, { status: 503 });
  }
  const osrodki = o.osrodki.map((v) => Object.fromEntries(o.kolumny.map((k, i) => [k, v[i]])) as unknown as Osrodek);
  const dzis = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });

  const { data: lista, error } = await db.from("ustawienia").select("*").eq("sms", true).order("user_id").limit(1000);
  if (error) throw error;
  const { data: tel, error: e2 } = await db.from("telefony").select("user_id,numer").limit(1000);
  if (e2) throw e2;
  const { data: stare, error: e3 } = await db.from("wyslane").select("user_id,dzien,pora").gt("dzien", dzis).limit(10000);
  if (e3) throw e3;
  const numery = new Map(tel!.map((t) => [t.user_id, t.numer]));
  let wyslane = 0, bledy = 0;
  for (const u of lista as Ustawienia[]) {
    const nr = numery.get(u.user_id);
    if (!nr) continue;
    if (wyslane + bledy >= LIMIT) { console.error("Osiągnięto dzienny limit SMS"); break; }
    const byly = new Set(stare!.filter((w) => w.user_id === u.user_id).map((w) => w.dzien + w.pora));
    const a = alerty(u, osrodki, p, miasta, dzis, byly);
    if (!a.length) continue;
    // Najpierw zapis, potem SMS: powtórne uruchomienie nie wyśle tego samego drugi raz.
    const { data: zapis, error: e } = await db.from("wyslane")
      .upsert(a.map((x) => ({ user_id: u.user_id, dzien: x.dzien, pora: x.pora, osrodek: x.o.id })), { onConflict: "user_id,dzien,pora", ignoreDuplicates: true }).select("dzien,pora");
    if (e || zapis!.length !== a.length) { bledy++; continue; }
    const blad = await sms(nr, tresc(a, u.jezyk, STRONA), `a${dzis}-${u.user_id.slice(0, 20)}`);
    if (blad) {
      bledy++;
      console.error(blad);
      for (const x of a) await db.from("wyslane").delete().match({ user_id: u.user_id, dzien: x.dzien, pora: x.pora });
    } else wyslane++;
  }
  console.log(JSON.stringify({ wyslane, bledy }));
  return Response.json({ wynik: "ok", wyslane, bledy });
});

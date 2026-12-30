// Codzienna wysyłka alertów o 17:30 czasu polskiego. Wywołuje ją tylko harmonogram Neon.
import { alerty, type Osrodek, type Prognoza, tresc, type Ustawienia } from "./logika.ts";
import { OFERTA, platne, sezon, tryb } from "./oferta.ts";
import { db, dzisiaj, sms, smsGotowe, STRONA } from "./uslugi.ts";

const LIMIT = Number(process.env.LIMIT_SMS_DZIENNIE || 200);
const plik = async (n: string) => {
  const r = await fetch(`${STRONA}${n}?t=${Date.now()}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${n}: ${r.status}`);
  return r.json();
};
const koniec = (wynik: string, dane = {}) => (console.log(JSON.stringify({ wynik, ...dane })), Response.json({ wynik, ...dane }));

async function wyslij(zaplanowano: Date): Promise<Response> {
  // Harmonogram działa w UTC i ma dwie godziny (lato i zima). Właściwa jest ta, która wypada o 17 w Polsce.
  const godzina = Number(zaplanowano.toLocaleString("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", hour12: false }));
  if (godzina !== 17) return koniec("inna godzina");
  // Neon ponawia nieudane wywołania do 72 godzin. Spóźniony alert nie ma sensu.
  if (Date.now() - zaplanowano.getTime() > 2 * 3600e3) return koniec("za późno");

  await db.query(`with a as (delete from kody where utworzono < now() - interval '2 days'),
    b as (delete from wejscia where utworzono < now() - interval '1 hour'),
    c as (delete from sesje where wygasa < now())
    delete from wyslane where dzien < current_date - 30`);
  if (!smsGotowe()) return koniec("brak SMSAPI_TOKEN");

  const [p, o] = await Promise.all([plik("prognoza.json"), plik("osrodki.json")]) as [Prognoza, { kolumny: string[]; osrodki: unknown[][] }];
  if (Date.now() - Date.parse(p.sprawdzono) > 13 * 3600e3) {
    console.error("Prognoza na stronie jest nieaktualna");
    return Response.json({ wynik: "stara prognoza" }, { status: 503, headers: { "Retry-After": "900" } });
  }
  const osrodki = o.osrodki.map((v) => Object.fromEntries(o.kolumny.map((k, i) => [k, v[i]])) as unknown as Osrodek);
  const dzis = dzisiaj();
  const { rows } = await db.query<Ustawienia & { numer: string; email: string; byly: string[] }>(`select u.*, t.numer, k.email,
      array(select w.dzien::text || w.pora from wyslane w where w.user_id = u.user_id and w.dzien > $1) as byly
    from ustawienia u join telefony t using (user_id) join konta k on k.id = u.user_id where u.sms and t.numer like '48%' order by u.user_id`, [dzis]);
  // Przy włączonych płatnościach alerty dostają tylko konta z opłaconym sezonem i niewykorzystanym limitem.
  const s = sezon(dzis), oplacone = new Map<string, string>();
  if (tryb() && s.trwa) {
    const { rows } = await db.query("select id, user_id from platnosci where sezon = $1 and testowa = $2 and stan = 'oplacona' and sms < $3 and user_id is not null", [s.sezon, tryb() === "test", OFERTA.limit_sms]);
    for (const p of rows) oplacone.set(p.user_id, p.id);
  }
  let wyslane = 0, bledy = 0;
  for (const u of rows) {
    if (wyslane + bledy >= LIMIT) { console.error("Osiągnięto dzienny limit SMS"); break; }
    const platnosc = platne(u.email) ? oplacone.get(u.user_id) : null;
    if (platnosc === undefined) continue;
    const a = alerty(u, osrodki, p, dzis, new Set(u.byly));
    if (!a.length) continue;
    const wpisy = a.flatMap((x) => x.obejmuje.map((dzien) => ({ dzien, pora: x.pora, osrodek: x.o.id })));
    // Najpierw zapis, potem SMS: powtórne wywołanie trafi na klucz główny i nie wyśle tego samego drugi raz.
    try {
      await db.query("insert into wyslane (user_id, dzien, pora, osrodek) select $1, dzien, pora, osrodek from jsonb_to_recordset($2) as x(dzien date, pora text, osrodek int)", [u.user_id, JSON.stringify(wpisy)]);
    } catch (e) {
      console.error("zapis alertu:", (e as Error).message);
      bledy++;
      continue;
    }
    const blad = await sms(u.numer, tresc(a, u.jezyk, STRONA), `a${dzis}-${u.user_id.slice(0, 20)}`);
    if (blad) {
      bledy++;
      console.error(blad);
      await db.query("delete from wyslane w using jsonb_to_recordset($2) as x(dzien date, pora text) where w.user_id = $1 and w.dzien = x.dzien and w.pora = x.pora", [u.user_id, JSON.stringify(wpisy)]);
    } else {
      wyslane++;
      if (platnosc) await db.query("update platnosci set sms = sms + 1 where id = $1", [platnosc]).catch((e) => console.error("licznik SMS:", (e as Error).message));
    }
  }
  return koniec("ok", { wyslane, bledy });
}

export default {
  async fetch(req: Request): Promise<Response> {
    // Neon usuwa nagłówki X-Neon-* z zewnętrznych żądań, więc ten nagłówek ma tylko harmonogram.
    if (req.method !== "POST" || !req.headers.get("x-neon-trigger-invocation-id")) return Response.json({ wynik: "brak dostępu" }, { status: 401 });
    try {
      const { data } = await req.json() as { data: { scheduled_at: string } };
      return await wyslij(new Date(data.scheduled_at));
    } catch (e) {
      console.error("wyslij:", (e as Error).message);
      return Response.json({ wynik: "blad" }, { status: 500 });
    }
  },
};

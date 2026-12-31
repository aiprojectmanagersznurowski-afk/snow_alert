// Opłata za sezon przez Stripe Checkout (BLIK i karta). Danych karty ani kodu BLIK nigdy nie widzimy.
import { createHmac, timingSafeEqual } from "node:crypto";
import { OFERTA, sezon, tryb } from "./oferta.ts";
import { db, dzisiaj, STRONA } from "./uslugi.ts";

/** Klucz testowy działa tylko w trybie testowym, a prawdziwy tylko w prawdziwym. Pomyłka wyłącza zakup. */
const klucz = () => {
  const k = process.env.STRIPE_KLUCZ ?? "", t = tryb();
  return process.env.STRIPE_WEBHOOK && (t === "tak" && /^[sr]k_live_/.test(k) || t === "test" && /^[sr]k_test_/.test(k)) ? k : null;
};

async function stripe(sciezka: string, dane?: Record<string, string>, idempotencja?: string): Promise<any> {
  const r = await fetch((process.env.STRIPE_URL || "https://api.stripe.com") + "/v1/" + sciezka, {
    method: dane ? "POST" : "GET", body: dane && new URLSearchParams(dane), signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${klucz()}`, "Stripe-Version": "2026-12-16.endive", ...(idempotencja && { "Idempotency-Key": idempotencja }) },
  });
  const j = await r.json() as any;
  if (!r.ok) throw new Error(`Stripe ${r.status} ${j.error?.code ?? j.error?.type ?? ""}`);
  return j;
}

/** Przepisuje do bazy bieżący stan ze Stripe. Stan idzie tylko do przodu, więc kolejność powiadomień nie ma znaczenia. */
async function uzgodnij(id: string): Promise<{ stan: string; url: string | null }> {
  const s = await stripe(`checkout/sessions/${encodeURIComponent(id)}?expand[]=payment_intent.latest_charge`);
  // Każdy zwrot, także częściowy po odstąpieniu od umowy, kończy dostęp.
  // Zamówienie z kodem na 100% kończy się bez płatności (payment_intent jest pusty), ale daje taki sam dostęp.
  const oplacona = s.payment_status === "paid" || s.status === "complete" && s.payment_status === "no_payment_required";
  const stan = s.payment_intent?.latest_charge?.amount_refunded > 0 ? "zwrocona" : oplacona ? "oplacona" : s.status === "expired" ? "wygasla" : "nowa";
  await db.query(`update platnosci set stan = $2, stripe_platnosc = coalesce($3, stripe_platnosc),
      oplacono = case when $2 in ('oplacona', 'zwrocona') then coalesce(oplacono, now()) end, zwrocono = case when $2 = 'zwrocona' then now() end
    where stripe_sesja = $1 and array_position('{nowa,wygasla,oplacona,zwrocona}'::text[], stan) < array_position('{nowa,wygasla,oplacona,zwrocona}'::text[], $2)`,
    [id, stan, s.payment_intent?.id ?? null]);
  return { stan, url: s.url };
}

export type Oferta = ReturnType<typeof sezon> & { cena_gr: number; limit_sms: number; test: boolean; oplacone: boolean; sms: number };
export async function oferta(user: string, sprawdz: boolean): Promise<Oferta> {
  const s = sezon(dzisiaj()), test = tryb() === "test";
  const wiersz = async () => (await db.query("select stan, sms, stripe_sesja from platnosci where user_id = $1 and sezon = $2 and testowa = $3 and stan in ('nowa', 'oplacona')", [user, s.sezon, test])).rows[0];
  let p = await wiersz();
  // Po powrocie ze Stripe pytamy wprost, bo powiadomienie może przyjść chwilę później.
  if (sprawdz && p?.stan === "nowa" && p.stripe_sesja && klucz()) {
    await uzgodnij(p.stripe_sesja).catch((e) => console.error("płatność:", (e as Error).message));
    p = await wiersz();
  }
  return { ...s, cena_gr: OFERTA.cena_gr, limit_sms: OFERTA.limit_sms, test, oplacone: p?.stan === "oplacona", sms: p?.sms ?? 0 };
}

/** Zwraca adres strony płatności albo powód odmowy. */
export async function kup(user: { id: string; email: string }, jezyk: "pl" | "en"): Promise<{ wynik: string; url?: string }> {
  const s = sezon(dzisiaj()), test = tryb() === "test", en = jezyk === "en";
  if (!klucz()) return { wynik: "niedostepne" };
  if (!s.sprzedaz) return { wynik: "po_sezonie" };
  // Alerty wysyłamy tylko na polskie numery, więc bez potwierdzonego polskiego numeru nie przyjmujemy pieniędzy.
  if (!(await db.query("select 1 from telefony where user_id = $1 and numer ~ '^48[4-8][0-9]{8}$'", [user.id])).rowCount) return { wynik: "numer" };

  const { rows: [p] } = await db.query("select id, stripe_sesja from platnosci where user_id = $1 and sezon = $2 and testowa = $3 and stan in ('nowa', 'oplacona')", [user.id, s.sezon, test]);
  if (p?.stripe_sesja) {
    const { stan, url } = await uzgodnij(p.stripe_sesja);
    if (stan === "oplacona") return { wynik: "oplacone" };
    if (stan === "nowa" && url) return { wynik: "ok", url };
  } else if (p) await db.query("delete from platnosci where id = $1 and stripe_sesja is null", [p.id]); // przerwana próba, której adresu nikt nie dostał

  // Unikalny indeks pilnuje, żeby naraz była jedna otwarta albo opłacona płatność za sezon.
  const { rows: [n] } = await db.query("insert into platnosci (user_id, sezon, kwota_gr, testowa) values ($1, $2, $3, $4) on conflict do nothing returning id", [user.id, s.sezon, OFERTA.cena_gr, test]);
  if (!n) return { wynik: "czekaj" };
  const powrot = STRONA + (en ? "en/" : ""), nazwa = en ? `Snow Alert: SMS alerts, season ${s.sezon}` : `Snow Alert: alerty SMS, sezon ${s.sezon}`;
  const sesja = await stripe("checkout/sessions", {
    mode: "payment", locale: jezyk, customer_email: user.email, client_reference_id: n.id,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "pln", "line_items[0][price_data][unit_amount]": String(OFERTA.cena_gr),
    "line_items[0][price_data][product_data][name]": nazwa, "payment_intent_data[description]": nazwa,
    "allowed_payment_method_types[0]": "blik", "allowed_payment_method_types[1]": "card", "adaptive_pricing[enabled]": "false", allow_promotion_codes: "true",
    expires_at: String(Math.floor(Date.now() / 1000) + 3600), success_url: `${powrot}?platnosc=ok`, cancel_url: `${powrot}?platnosc=anulowana`,
  }, n.id);
  const { rowCount } = await db.query("update platnosci set stripe_sesja = $2 where id = $1", [n.id, sesja.id]);
  return rowCount ? { wynik: "ok", url: sesja.url } : { wynik: "czekaj" };
}

function podpis(naglowek: string, tresc: string): boolean {
  const pola = naglowek.split(",").map((x) => x.split("=", 2)), t = pola.find(([k]) => k === "t")?.[1] ?? "";
  if (!(Math.abs(Date.now() / 1000 - Number(t)) < 300)) return false;
  const dobry = createHmac("sha256", process.env.STRIPE_WEBHOOK!).update(`${t}.${tresc}`).digest();
  return pola.some(([k, v]) => { const b = Buffer.from(k === "v1" ? v ?? "" : "", "hex"); return b.length === dobry.length && timingSafeEqual(b, dobry); });
}

/** Powiadomienia ze Stripe. Treść mówi tylko, o którą płatność chodzi; stan zawsze pobieramy sami. */
export async function powiadomienie(req: Request): Promise<Response> {
  const tresc = await req.text();
  if (!klucz()) return new Response("wyłączone", { status: 503 });
  if (!podpis(req.headers.get("stripe-signature") ?? "", tresc)) return new Response("zły podpis", { status: 400 });
  const { type, data } = JSON.parse(tresc) as { type: string; data: { object: { id: string; payment_intent?: string | null } } };
  if (type.startsWith("checkout.session.")) await uzgodnij(data.object.id);
  else if (type === "charge.refunded" && data.object.payment_intent) {
    const { data: sesje } = await stripe(`checkout/sessions?payment_intent=${encodeURIComponent(data.object.payment_intent)}`);
    for (const s of sesje) await uzgodnij(s.id);
  }
  return new Response("ok");
}

// Czysta logika alertów: bez sieci i bazy, sprawdzana w testy/logika.test.ts.
export type Ustawienia = {
  user_id: string; jezyk: string; kraje: string[]; miejsce: string | null; lat: number | null; lon: number | null;
  promien_km: number | null; min_dni: number; tylko_krzeslo: boolean; w_dzien: boolean; nocna: boolean;
};
export type Osrodek = { id: number; name: string; country: string; lat: number; lon: number; gondolas: number; chairs: number; pistes_km: number };
type Dzien = number[] | null;
export type Prognoza = { sprawdzono: string; dni: string[]; cele: string[]; dane: [number, Dzien[]][] };
/** Kolejne dni jazdy: ile, i czy prognoza kończy się przed końcem serii. */
export type Seria = { ile: number; otwarta: boolean };
export type Alert = { dzien: string; pora: "dzien" | "noc"; ile: number; o: Osrodek; km: number | null; snieg: number; temp: number; seria: Seria; min_dni: number; obejmuje: string[] };

// Tylko kraje z radaru i Niemcy: ogranicza wyłudzanie drogich SMS-ów za granicę.
const KRAJE: Record<string, RegExp> = { "48": /^[4-8]\d{8}$/, "420": /^[67]\d{8}$/, "421": /^9\d{8}$/, "43": /^6\d{8,12}$/, "49": /^1[5-7]\d{8,9}$/ };
export function numer(wpis: string): string | null {
  let s = String(wpis).replace(/[\s().-]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (/^\d{9}$/.test(s)) s = "+48" + s;
  if (!/^\+\d{10,14}$/.test(s)) return null;
  s = s.slice(1);
  return Object.entries(KRAJE).some(([p, r]) => s.startsWith(p) && r.test(s.slice(p.length))) ? s : null;
}

export function km(a: number[], o: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const h = Math.sin((o.lat - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(o.lat * r) * Math.sin((o.lon - a[1]) * r / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)));
}

/**
 * Ile dni z rzędu da się jeździć od dnia i. Pierwszy dzień musi spełniać wszystkie warunki (pole 5),
 * a kolejne mróz i pogodę (pole 11): świeży śnieg na mrozie zostaje. To samo liczy strona/app.js.
 */
export function seria(f: Dzien[] | undefined, i: number): Seria {
  if (!f?.[i]?.[5]) return { ile: 0, otwarta: false };
  let j = i + 1;
  while (j < f.length && (f[j]?.[5] || f[j]?.[11])) j++;
  return { ile: j - i, otwarta: j === f.length };
}

export function alerty(u: Ustawienia, osrodki: Osrodek[], p: Prognoza, dzis: string, byly: Set<string>): Alert[] {
  const dom = u.lat !== null && u.lon !== null ? [Number(u.lat), Number(u.lon)] : null;
  const dane = new Map(p.dane), out: Alert[] = [], zajete = new Set(byly);
  const pasuje = osrodki.filter((o) => u.kraje.includes(o.country) && (!u.tylko_krzeslo || o.gondolas + o.chairs > 0))
    .map((o) => ({ o, km: dom ? km(dom, o) : null }))
    .filter((x) => !u.promien_km || x.km === null || x.km <= u.promien_km);
  for (const [i, dzien] of p.dni.entries()) {
    if (dzien <= dzis) continue;
    const cel = p.cele.includes(dzien);
    for (const [pora, wl, s, t] of [["dzien", u.w_dzien && (cel || u.min_dni > 1), 0, 1], ["noc", u.nocna && cel, 6, 7]] as const) {
      // Jednodniowe wypady: pojutrze i weekend. Dłuższe wyjazdy mogą zacząć się w dowolnym dniu prognozy.
      if (!wl || zajete.has(dzien + pora)) continue;
      const noc = pora === "noc";
      const w = pasuje.map((x) => ({ ...x, f: dane.get(x.o.id) })).filter(({ f }) => noc ? f?.[i]?.[10] : seria(f, i).ile >= u.min_dni);
      if (!w.length) continue;
      // Najbliższy, a bez miejsca zamieszkania największy ośrodek.
      w.sort((a, b) => a.km !== null && b.km !== null ? a.km - b.km : b.o.pistes_km - a.o.pistes_km);
      const { o, km: odl, f } = w[0], x = noc ? { ile: 1, otwarta: false } : seria(f, i);
      // Dni tej serii ze świeżym śniegiem są już w tym alercie, więc nie dostaną osobnego.
      const obejmuje = p.dni.slice(i, i + x.ile).filter((d, k) => !zajete.has(d + pora) && (noc || f![i + k]![5]));
      for (const d of obejmuje) zajete.add(d + pora);
      out.push({ dzien, pora, ile: w.length, o, km: odl, snieg: f![i]![s], temp: f![i]![t], seria: x, min_dni: noc ? 1 : u.min_dni, obejmuje });
    }
  }
  return out;
}

export const ascii = (s: string) =>
  s.replace(/[łŁ]/g, (c) => c === "ł" ? "l" : "L").replace(/ß/g, "ss").replace(/[–—]/g, "-").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, "");

const DNI = { pl: ["nd", "pn", "wt", "sr", "czw", "pt", "sob"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
function data(dzien: string, en: boolean, plus = 0): string {
  const [r, m, d] = dzien.split("-").map(Number), x = new Date(Date.UTC(r, m - 1, d + plus));
  return `${DNI[en ? "en" : "pl"][x.getUTCDay()]} ${x.getUTCDate()}.${String(x.getUTCMonth() + 1).padStart(2, "0")}`;
}
/** Jeden SMS na użytkownika: pierwszy alert z liczbą dni jazdy i linkiem oraz informacja o kolejnych terminach. */
export function tresc(a: Alert[], jezyk: string, strona: string): string {
  const en = jezyk === "en", x = a[0], { ile, otwarta } = x.seria, od = data(x.dzien, en);
  const kiedy = x.pora === "noc" ? (en ? `night skiing ${od}` : `nocna jazda ${od}`)
    : (otwarta ? "min. " : "") + ile + (en ? (ile === 1 ? " ski day" : " ski days") : (ile === 1 ? " dzien jazdy" : " dni jazdy"))
      + (otwarta ? (en ? ` from ${od}` : ` od ${od}`) : ile === 1 ? ` ${od}` : ` ${od}-${data(x.dzien, en, ile - 1)}`);
  const naz = ascii(x.o.name).slice(0, 28).trim(), gdzie = x.km === null ? "" : ` (${x.km} km)`;
  const inne = x.ile > 1 ? (en ? ` +${x.ile - 1} more.` : ` +${x.ile - 1} innych.`) : "";
  const terminy = a.length > 1 ? (en ? " More dates on the map." : " Wiecej terminow na mapie.") : "";
  const url = `${strona}${en ? "en/" : ""}?d=${x.dzien}&o=${x.o.id}${x.pora === "noc" ? "&n=1" : ""}${x.min_dni > 1 ? `&s=${x.min_dni}` : ""}`;
  const sms = (...dodatki: string[]) => `Snow Alert: ${naz}${gdzie}, ${kiedy}, ${x.snieg} cm ${en ? "of snow, max" : "sniegu, maks."} ${x.temp}C.${dodatki.join("")} ${url}`;
  // Dodatki odpadają, jeśli dzięki temu wystarczy jeden SMS (160 znaków).
  return [sms(inne, terminy), sms(inne), sms()].find((s) => s.length <= 160) ?? sms(inne, terminy);
}

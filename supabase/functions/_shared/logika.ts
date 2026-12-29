// Czysta logika alertów: bez sieci i bazy, sprawdzana w testy/logika.test.ts.
export type Ustawienia = {
  user_id: string; jezyk: string; kraje: string[]; miasto: string | null; max_km: number | null;
  tylko_krzeslo: boolean; w_dzien: boolean; nocna: boolean;
};
export type Osrodek = { id: number; name: string; country: string; lat: number; lon: number; gondolas: number; chairs: number; pistes_km: number };
type Dzien = number[] | null;
export type Prognoza = { sprawdzono: string; dni: string[]; cele: string[]; dane: [number, Dzien[]][] };
export type Alert = { dzien: string; pora: "dzien" | "noc"; ile: number; o: Osrodek; km: number | null; snieg: number; temp: number };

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

export function alerty(u: Ustawienia, osrodki: Osrodek[], p: Prognoza, miasta: Record<string, number[]>, dzis: string, byly: Set<string>): Alert[] {
  const start = u.miasto ? miasta[u.miasto] : undefined;
  const dane = new Map(p.dane), out: Alert[] = [];
  const pasuje = osrodki.filter((o) => u.kraje.includes(o.country) && (!u.tylko_krzeslo || o.gondolas + o.chairs > 0))
    .map((o) => ({ o, km: start ? km(start, o) : null }))
    .filter((x) => !u.max_km || x.km === null || x.km <= u.max_km);
  for (const dzien of p.cele) {
    const i = p.dni.indexOf(dzien);
    if (i < 0 || dzien <= dzis) continue;
    for (const [pora, wl, ok, s, t] of [["dzien", u.w_dzien, 5, 0, 1], ["noc", u.nocna, 10, 6, 7]] as const) {
      if (!wl || byly.has(dzien + pora)) continue;
      const w = pasuje.filter((x) => dane.get(x.o.id)?.[i]?.[ok]);
      if (!w.length) continue;
      // Najbliższy, a bez wybranego miasta największy ośrodek.
      w.sort((a, b) => a.km !== null && b.km !== null ? a.km - b.km : b.o.pistes_km - a.o.pistes_km);
      const f = dane.get(w[0].o.id)![i]!;
      out.push({ dzien, pora, ile: w.length, o: w[0].o, km: w[0].km, snieg: f[s], temp: f[t] });
    }
  }
  return out;
}

export const ascii = (s: string) =>
  s.replace(/[łŁ]/g, (c) => c === "ł" ? "l" : "L").replace(/ß/g, "ss").replace(/[–—]/g, "-").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, "");

const DNI = { pl: ["nd", "pn", "wt", "sr", "czw", "pt", "sob"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
/** Jeden SMS na użytkownika: pierwszy alert z linkiem i liczba kolejnych terminów. */
export function tresc(a: Alert[], jezyk: string, strona: string): string {
  const en = jezyk === "en", x = a[0], [r, m, d] = x.dzien.split("-").map(Number);
  const dz = DNI[en ? "en" : "pl"][new Date(Date.UTC(r, m - 1, d)).getUTCDay()] + ` ${d}.${String(m).padStart(2, "0")}`;
  const noc = x.pora === "noc" ? (en ? " night" : " noc") : "";
  const naz = ascii(x.o.name).slice(0, 28).trim(), gdzie = x.km === null ? "" : ` (${x.km} km)`;
  const inne = x.ile > 1 ? (en ? ` +${x.ile - 1} more.` : ` +${x.ile - 1} innych.`) : "";
  const terminy = a.length > 1 ? (en ? " More dates on the map." : " Wiecej terminow na mapie.") : "";
  const url = `${strona}${en ? "en/" : ""}?d=${x.dzien}&o=${x.o.id}${x.pora === "noc" ? "&n=1" : ""}`;
  return en
    ? `Snow Alert ${dz}${noc}: ${naz}${gdzie}, ${x.snieg} cm of snow, max ${x.temp}C.${inne}${terminy} ${url}`
    : `Snow Alert ${dz}${noc}: ${naz}${gdzie}, ${x.snieg} cm sniegu, maks. ${x.temp}C.${inne}${terminy} ${url}`;
}

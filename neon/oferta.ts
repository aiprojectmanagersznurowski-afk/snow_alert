// Oferta alertów SMS. Cena, limit i daty są tylko tutaj; strona dostaje je z funkcji api.
export const OFERTA = {
  cena_gr: 5900, // 59 zł za sezon
  limit_sms: 300, // alertów SMS na użytkownika w sezonie; nadal najwyżej jeden dziennie
  od: "12-01", do: "03-31", // sezon: od 1 grudnia do 31 marca
  sprzedaz_od: "10-01", sprzedaz_do: "02-28", // pod koniec sezonu nie sprzedajemy już pełnej opłaty
};

export type Sezon = { sezon: string; od: string; do: string; trwa: boolean; sprzedaz: boolean; sprzedaz_od: string }; // sprzedaz_od: najbliższe otwarcie sprzedaży
/** Trwający albo najbliższy sezon dla dnia RRRR-MM-DD. */
export function sezon(dzis: string): Sezon {
  const y = Number(dzis.slice(0, 4)) - (dzis.slice(5) > OFERTA.do ? 0 : 1), n = y + 1;
  const od = `${y}-${OFERTA.od}`, koniec = `${n}-${OFERTA.do}`, ostatni = `${n}-${OFERTA.sprzedaz_do}`;
  return { sezon: `${y}/${String(n).slice(2)}`, od, do: koniec, trwa: dzis >= od && dzis <= koniec, sprzedaz: dzis >= `${y}-${OFERTA.sprzedaz_od}` && dzis <= ostatni, sprzedaz_od: `${dzis > ostatni ? n : y}-${OFERTA.sprzedaz_od}` };
}

/** PLATNOSCI: "tak" (prawdziwe, dla wszystkich), "test" (tylko konta z PLATNOSCI_TESTERZY), cokolwiek innego: wyłączone. */
export const tryb = () => process.env.PLATNOSCI === "tak" ? "tak" : process.env.PLATNOSCI === "test" ? "test" : null;
/** Czy to konto musi opłacić sezon. W trybie testowym pozostali użytkownicy niczego nie widzą i nie tracą alertów. */
export const platne = (email: string) => tryb() === "tak"
  || tryb() === "test" && (process.env.PLATNOSCI_TESTERZY ?? "").toLowerCase().split(/[\s,;]+/).includes(email.toLowerCase());

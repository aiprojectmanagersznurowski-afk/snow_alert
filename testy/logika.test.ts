import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sezon } from "../neon/oferta.ts";
import { alerty, numer, seria, tresc } from "../neon/logika.ts";
const j = (n: string) => JSON.parse(readFileSync(new URL("../strona/" + n, import.meta.url), "utf8"));
const o = j("osrodki.json");
const osrodki = o.osrodki.map((v: unknown[]) => Object.fromEntries(o.kolumny.map((k: string, i: number) => [k, v[i]])));
const zero = [0, 5, 100, 80, 5, 0, 0, 5, 80, 5, 0];
const p = { sprawdzono: "", dni: ["2027-01-01", "2027-01-02", "2027-01-03"], cele: ["2027-01-02", "2027-01-03"],
  dane: osrodki.map((r: any) => [r.id, [zero, r.id === 1 || r.id === 2 ? [14, -3.2, 40, 30, 0, 1, 9, -5, 20, 0, r.id === 2 ? 1 : 0] : zero, zero]]) } as any;
const u = { user_id: "x", jezyk: "pl", kraje: ["PL", "CZ", "SK", "AT"], miejsce: "Wrocław", lat: 51.1, lon: 17.03, promien_km: null, min_dni: 1, tylko_krzeslo: true, w_dzien: true, nocna: false };
test("numery", () => {
  for (const s of ["601 234 567", "+48 601-234-567", "0048601234567"]) assert.equal(numer(s), "48601234567");
  for (const s of ["", "123", "+1 202 555 0100", "+420 601 234 567", "+421 901 234 567", "+43 660 1234567", "+49 1512 3456789", "+4860123456", "+48123456789012", "abc"]) assert.equal(numer(s), null);
});
test("najbliższy ośrodek i bez powtórek", () => {
  const a = alerty(u, osrodki, p, "2026-12-31", new Set());
  assert.equal(a.length, 1); assert.equal(a[0].o.id, 2); assert.equal(a[0].ile, 2); assert.ok(a[0].km! < 120);
  assert.equal(alerty(u, osrodki, p, "2026-12-31", new Set(["2027-01-02dzien"])).length, 0);
  assert.equal(alerty(u, osrodki, p, "2027-01-02", new Set()).length, 0);
});
test("filtry", () => {
  assert.equal(alerty({ ...u, kraje: ["SK"] }, osrodki, p, "2026-12-31", new Set())[0].o.id, 1);
  assert.equal(alerty({ ...u, promien_km: 50 }, osrodki, p, "2026-12-31", new Set()).length, 0);
  assert.equal(alerty({ ...u, miejsce: null, lat: null, lon: null }, osrodki, p, "2026-12-31", new Set())[0].o.id, 1);
  assert.deepEqual(alerty({ ...u, nocna: true }, osrodki, p, "2026-12-31", new Set()).map((x) => x.pora), ["dzien", "noc"]);
});
test("treść mieści się w dwóch SMS-ach i jest w ASCII", () => {
  const a = alerty({ ...u, nocna: true }, osrodki, p, "2026-12-31", new Set());
  for (const l of ["pl", "en"]) {
    const t = tresc(a, l, "https://snowalert.pl/");
    console.log(t.length, t); assert.ok(t.length <= 306); assert.match(t, /^[\x20-\x7e]+$/);
    assert.match(t, l === "en" ? /\/en\/\?d=2027-01-02&o=2$/ : /snowalert\.pl\/\?d=2027-01-02&o=2$/);
  }
  for (const r of osrodki) assert.ok(tresc([{ ...a[0], o: r, km: 1234, ile: 990, min_dni: 5, seria: { ile: 5, otwarta: false } }], "pl", "https://snowalert.pl/").length <= 160);
});

// Dzień: P = wszystkie warunki, j = mróz i pogoda bez świeżego śniegu, . = nic.
const dzien = (c: string) => c === "P" ? [14, -3.2, 40, 30, 0, 1, 9, -5, 20, 0, 0, 1] : c === "j" ? [1, -3.2, 40, 30, 0, 0, 1, -5, 20, 0, 0, 1] : [...zero, 0];
const DNI = ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"]; // piątek-czwartek
const prog = (plan: Record<number, string>) => ({ sprawdzono: "", dni: DNI, cele: ["2027-01-02", "2027-01-03"],
  dane: osrodki.map((r: any) => [r.id, [...(plan[r.id] ?? ".......")].map(dzien)]) }) as any;
const DZIS = "2026-12-31";
test("dni jazdy z rzędu", () => {
  const s = (x: string, i: number) => seria([...x].map(dzien), i);
  assert.deepEqual(s(".Pjj.j.", 1), { ile: 3, otwarta: false });
  assert.deepEqual(s("...PjPj", 3), { ile: 4, otwarta: true });
  assert.equal(s(".Pjj...", 2).ile, 0); // seria zaczyna się od świeżego śniegu
  assert.equal(s("P......", 0).ile, 1);
  assert.equal(seria([dzien("P"), null], 0).ile, 1);
  assert.equal(seria(undefined, 0).ile, 0);
  assert.equal(seria([[14, -3, 40, 30, 0, 1], [14, -3, 40, 30, 0, 1]], 0).ile, 2); // stary plik bez pola 11
});
test("najmniejsza liczba dni i dowolny początek wyjazdu", () => {
  const p7 = prog({ 1: "....Pjj", 2: ".P....." });
  assert.deepEqual(alerty(u, osrodki, p7, DZIS, new Set()).map((x) => [x.dzien, x.o.id]), [["2027-01-02", 2]]);
  const d = alerty({ ...u, min_dni: 3 }, osrodki, p7, DZIS, new Set());
  assert.deepEqual(d.map((x) => [x.dzien, x.o.id, x.seria.ile, x.seria.otwarta]), [["2027-01-05", 1, 3, true]]);
  assert.equal(alerty({ ...u, min_dni: 4 }, osrodki, p7, DZIS, new Set()).length, 0);
  assert.equal(alerty({ ...u, min_dni: 3, promien_km: 100 }, osrodki, p7, DZIS, new Set()).length, 0);
});
test("jeden wyjazd to jeden alert", () => {
  const p7 = prog({ 2: ".PPjP.." }), v = { ...u, min_dni: 2 };
  const a = alerty(v, osrodki, p7, DZIS, new Set());
  assert.equal(a.length, 1); assert.deepEqual(a[0].obejmuje, ["2027-01-02", "2027-01-03", "2027-01-05"]);
  assert.equal(alerty(v, osrodki, p7, "2027-01-01", new Set(a[0].obejmuje.map((d) => d + "dzien"))).length, 0);
  const klucze = alerty(v, osrodki, prog({ 2: ".Pj.PP.", 1: "..PjjP." }), DZIS, new Set()).flatMap((x) => x.obejmuje);
  assert.equal(new Set(klucze).size, klucze.length);
});
test("treść: liczba dni i daty", () => {
  const t = (plan: string, x = {}, l = "pl") => tresc(alerty({ ...u, ...x }, osrodki, prog({ 2: plan }), DZIS, new Set()), l, "https://snowalert.pl/");
  for (const s of [t(".P....."), t(".Pjj..."), t(".Pjjjjj", { min_dni: 3 }), t(".Pjj...", {}, "en"), t(".Pjjjjj", {}, "en")]) console.log(s.length, s);
  assert.match(t(".P....."), /, 1 dzien jazdy sob 2\.01, /);
  assert.match(t(".Pjj..."), /, 3 dni jazdy sob 2\.01-pn 4\.01, /);
  assert.match(t(".Pjjjjj", { min_dni: 3 }), /, min\. 6 dni jazdy od sob 2\.01, .*&s=3$/);
  assert.match(t(".Pjj...", {}, "en"), /, 3 ski days Sat 2\.01-Mon 4\.01, /);
});

test("sezon i okres sprzedaży", () => {
  const s = (d: string) => { const x = sezon(d); return [x.sezon, x.trwa, x.sprzedaz, x.sprzedaz_od]; };
  assert.deepEqual(s("2026-12-30"), ["2026/27", true, true, "2026-10-01"]);
  assert.deepEqual(s("2027-02-28"), ["2026/27", true, true, "2026-10-01"]);
  assert.deepEqual(s("2027-03-31"), ["2026/27", true, false, "2027-10-01"]);
  assert.deepEqual(s("2027-04-01"), ["2027/28", false, false, "2027-10-01"]);
  assert.deepEqual(s("2027-10-01"), ["2027/28", false, true, "2027-10-01"]);
  assert.equal(sezon("2099-12-01").sezon, "2099/00");
});

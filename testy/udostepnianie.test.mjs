import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adres, strona } from '../functions/_alert.js';

const O = { kolumny: ['id', 'name'], osrodki: [[1, 'Jasná "<b>'], [2, 'Bez prognozy']] };
const P = { dni: ['2027-01-01', '2027-01-02'], dane: [[1, [[27, -3.6, 40, 31, 0, 1, 27, -7.5, 62, 0, 0, 1], [2, 1, 90, 20, 0, 0, 12, -4.7, 24, 0.6, 1, 0]]]] };

test('adres przyjmuje tylko ośrodek, prawdziwą datę i nocną jazdę', () => {
  assert.deepEqual(adres(['1', '2027-01-02']), { id: 1, dzien: '2027-01-02', noc: false });
  assert.deepEqual(adres(['1', '2027-01-02', 'noc']), { id: 1, dzien: '2027-01-02', noc: true });
  for (const z of [undefined, ['1'], ['x', '2027-01-02'], ['1', '2027-02-30'], ['1', '2027-01-02', 'x'], ['1', '2027-01-02', 'noc', 'x'], ['1', '"><script>']]) assert.equal(adres(z), null);
});

test('podgląd nazywa alertem tylko dzień, który spełnia warunki', () => {
  const s = (j, id, dzien, noc) => strona(j, { id, dzien, noc }, O, P, 'https://snowalert.pl');
  const a = s('pl', 1, '2027-01-01', false);
  assert.match(a, /Alert śniegowy: Jasná &#34;&#60;b&#62;, piątek, 1 stycznia/);
  assert.match(a, /27 cm świeżego śniegu, najwyżej -3,6 °C, porywy do 31 km\/h/);
  assert.match(a, /og:url" content="https:\/\/snowalert.pl\/a\/1\/2027-01-01"/);
  assert.match(a, /location.replace\("\/\?d=2027-01-01&o=1"\)/);
  assert.ok(!a.includes('<b>'));
  const b = s('pl', 1, '2027-01-02', false);
  assert.match(b, /Prognoza: Jasná[^]*Świeży śnieg: 2 cm, najwyżej 1 °C, porywy do 20 km\/h, chmury 90%. Nie spełnia wszystkich warunków alertu/);
  assert.doesNotMatch(b, /Alert śniegowy|cm świeżego/);
  const n = s('en', 1, '2027-01-01', true);
  assert.match(n, /Forecast:.*\(night skiing\)[^]*Does not meet every alert condition/);
  assert.doesNotMatch(n, /cloud/);
  assert.match(s('en', 1, '2027-01-02', true), /Snow alert:.*\(night skiing\)[^]*12 cm of fresh snow[^]*"\/en\/\?d=2027-01-02&o=1&n=1"/);
  assert.doesNotMatch(s('pl', 1, '2026-12-01', false), /cm świeżego/);
  assert.match(s('pl', 2, '2027-01-01', false), /sprawdź prognozę/);
  assert.equal(s('pl', 99, '2027-01-01', false), null);
});

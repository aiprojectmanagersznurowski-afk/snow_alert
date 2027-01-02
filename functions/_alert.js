// Udostępniony ośrodek i dzień: /a/<id ośrodka>/<RRRR-MM-DD>[/noc] i to samo pod /en/a/.
// Facebook i komunikatory czytają stąd tytuł i obrazek, a człowiek od razu trafia na mapę z tym ośrodkiem.
// Adres nie zawiera niczego o osobie, która udostępnia.
const T = {
  pl: {
    lang: 'pl-PL', baza: '/', tytul: (o, d) => `Alert śniegowy: ${o}, ${d}`, bez: (o, d) => `${o}, ${d}: sprawdź prognozę`, noc: ' (nocna jazda)',
    opis: (s, t, w) => `${s} cm świeżego śniegu, najwyżej ${t} °C, porywy do ${w} km/h. Sprawdź aktualną prognozę na snowalert.pl.`,
    prognoza: (o, d) => `Prognoza: ${o}, ${d}`, nie: (s, t, w, c) => `Świeży śnieg: ${s} cm, najwyżej ${t} °C, porywy do ${w} km/h${c === null ? '' : `, chmury ${c}%`}. Nie spełnia wszystkich warunków alertu. Sprawdź aktualną prognozę na snowalert.pl.`,
    opisBez: 'Świeży śnieg, mróz i pogoda dla 990 ośrodków w Polsce, Czechach, Słowacji i Austrii.', link: 'Zobacz na mapie', n: x => String(x).replace('.', ','),
  },
  en: {
    lang: 'en-GB', baza: '/en/', tytul: (o, d) => `Snow alert: ${o}, ${d}`, bez: (o, d) => `${o}, ${d}: check the forecast`, noc: ' (night skiing)',
    opis: (s, t, w) => `${s} cm of fresh snow, ${t} °C at most, gusts up to ${w} km/h. Check the latest forecast on snowalert.pl.`,
    prognoza: (o, d) => `Forecast: ${o}, ${d}`, nie: (s, t, w, c) => `Fresh snow: ${s} cm, ${t} °C at most, gusts up to ${w} km/h${c === null ? '' : `, cloud ${c}%`}. Does not meet every alert condition. Check the latest forecast on snowalert.pl.`,
    opisBez: 'Fresh snow, frost and weather for 990 resorts in Poland, Czechia, Slovakia and Austria.', link: 'See it on the map', n: String,
  },
};
const html = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function adres(sciezka = []) {
  const [id, dzien, pora, ...reszta] = sciezka;
  const d = new Date(`${dzien}T12:00:00Z`);
  if (!/^\d{1,5}$/.test(id || '') || !/^\d{4}-\d\d-\d\d$/.test(dzien || '') || isNaN(d) || d.toISOString().slice(0, 10) !== dzien
    || reszta.length || (pora !== undefined && pora !== 'noc')) return null;
  return { id: +id, dzien, noc: pora === 'noc' };
}

export function strona(jezyk, a, osrodki, prognoza, origin) {
  const t = T[jezyk], w = osrodki.osrodki.find(o => o[0] === a.id);
  if (!w) return null;
  const nazwa = w[osrodki.kolumny.indexOf('name')];
  const f = prognoza?.dane.find(o => o[0] === a.id)?.[1]?.[prognoza.dni.indexOf(a.dzien)];
  // Kolumny prognozy opisuje sprawdz_snieg.py: 0-5 dzień, 6-10 noc.
  const [snieg, temp, poryw, ok, chmury] = f ? (a.noc ? [f[6], f[7], f[8], f[10], null] : [f[0], f[1], f[3], f[5], f[2]]) : [];
  const data = new Date(`${a.dzien}T12:00:00Z`).toLocaleDateString(t.lang, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) + (a.noc ? t.noc : '');
  const tytul = (!f ? t.bez : ok ? t.tytul : t.prognoza)(nazwa, data), opis = f ? (ok ? t.opis : t.nie)(snieg, t.n(temp), poryw, chmury) : t.opisBez;
  const cel = `${t.baza}?d=${a.dzien}&o=${a.id}${a.noc ? '&n=1' : ''}`, url = `${origin}${t.baza}a/${a.id}/${a.dzien}${a.noc ? '/noc' : ''}`;
  const og = { 'og:type': 'website', 'og:site_name': 'Snow Alert', 'og:locale': t.lang.replace('-', '_'), 'og:url': url, 'og:title': tytul, 'og:description': opis,
    'og:image': `${origin}/podglad/${a.id}.jpg`, 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': nazwa };
  return `<!DOCTYPE html>
<html lang="${jezyk}"><head><meta charset="utf-8"><title>${html(tytul)}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${html(opis)}"><meta name="twitter:card" content="summary_large_image">
${Object.entries(og).map(([k, v]) => `<meta property="${k}" content="${html(v)}">`).join('\n')}
<script>location.replace(${JSON.stringify(cel)})</script></head><body><p><a href="${html(cel)}">${t.link}</a></p></body></html>`;
}

export const obsluga = jezyk => async ({ request, params, env }) => {
  const { origin } = new URL(request.url), dom = Response.redirect(origin + T[jezyk].baza, 302);
  const a = adres(params.sciezka);
  if (!a) return dom;
  const plik = async p => { const r = await env.ASSETS.fetch(new URL(p, origin)); if (!r.ok) throw new Error(p); return r.json(); };
  try {
    const [o, p] = await Promise.all([plik('/osrodki.json'), plik('/prognoza.json').catch(() => null)]);
    const s = strona(jezyk, a, o, p, origin);
    return s ? new Response(s, { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'public, max-age=600' } }) : dom;
  } catch { return dom; }
};

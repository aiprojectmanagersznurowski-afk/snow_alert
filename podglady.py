#!/usr/bin/env python3
"""Obrazki do podglądu linków na Facebooku: strona/podglad/<id>.jpg, jeden na ośrodek.

Bez dat i liczb, bo te są w tytule linku, a Facebook zapamiętuje obrazek na długo.
Te same dane dają te same pliki, więc Cloudflare wysyła tylko zmienione.
"""
import json, math
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

STRONA = Path(__file__).resolve().parent / "strona"
W, H, S = 1200, 630, 2  # S: rysowanie w podwójnej wielkości wygładza krawędzie mapy
SKY, LAND, DOT, RED, YELLOW, WHITE = "#0b5cad", "#ffffff", "#8fb3d6", "#e3202b", "#ffd23c", "#ffffff"
SKALA, MX, MY = 112 * S, 890 * S, 315 * S  # piksele na stopień szerokości i miejsce ośrodka na obrazku
COS = math.cos(math.radians(51.2))
_fonty = {}


def font(px, waga, ext=False):
    k = (px, waga, ext)
    if k not in _fonty:
        f = ImageFont.truetype(str(STRONA / f"zasoby/overpass-latin{'-ext' if ext else ''}-wght-normal.woff2"), px)
        f.set_variation_by_axes([waga])
        _fonty[k] = f
    return _fonty[k]


def kawalki(s, px, waga):
    """Czcionka jest w dwóch plikach: znaki spoza Latin-1 (ł, ś, č) są w drugim."""
    out = []
    for c in s:
        ext = 0x100 <= ord(c) < 0x2000
        if out and out[-1][0] == ext:
            out[-1][1] += c
        else:
            out.append([ext, c])
    return [(font(px, waga, e), t) for e, t in out]


def szer(s, px, waga):
    return sum(f.getlength(t) for f, t in kawalki(s, px, waga))


def pisz(d, x, y, s, px, waga, kolor=WHITE):
    for f, t in kawalki(s, px, waga):
        d.text((x, y), t, font=f, fill=kolor, anchor="ls")
        x += f.getlength(t)


def lamanie(s, px, waga, maks):
    linie = [""]
    for w in s.split():
        proba = (linie[-1] + " " + w).strip()
        if linie[-1] and szer(proba, px, waga) > maks:
            linie.append(w)
        else:
            linie[-1] = proba
    return linie


def obrazek(r, osrodki, granice):
    im = Image.new("RGB", (W * S, H * S), SKY)
    d = ImageDraw.Draw(im)
    xy = lambda lon, lat: (MX + (lon - r["lon"]) * COS * SKALA, MY - (lat - r["lat"]) * SKALA)
    for g in granice.values():
        p = [xy(*q) for q in g]
        d.polygon(p, fill=LAND)
        d.line(p + p[:1], fill=SKY, width=3 * S)
    for lon, lat in osrodki:
        x, y = xy(lon, lat)
        if 0 < x < W * S and 0 < y < H * S:
            d.ellipse([x - 3 * S, y - 3 * S, x + 3 * S, y + 3 * S], fill=DOT)
    for q, k in ((34, SKY), (30, YELLOW), (22, WHITE), (18, RED)):
        d.ellipse([MX - q * S, MY - q * S, MX + q * S, MY + q * S], fill=k)
    d.rectangle([0, 0, 600 * S, H * S], fill=SKY)
    im = im.resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for a in (90, 30, 150):  # znak Snow Alert
        dx, dy = 20 * math.cos(math.radians(a)), 20 * math.sin(math.radians(a))
        d.line([78 - dx, 82 - dy, 78 + dx, 82 + dy], fill=WHITE, width=6)
    pisz(d, 112, 94, "Snow Alert", 36, 800)
    for px in (76, 68, 60, 52, 46, 40):
        linie = lamanie(r["name"], px, 800, 510)
        if len(linie) <= 3 and all(szer(x, px, 800) <= 510 for x in linie):
            break
    y = 330 - (len(linie) - 1) * px * 1.08 / 2 + px * 0.2
    for x in linie:
        pisz(d, 56, y, x, px, 800)
        y += px * 1.08
    miejsce = ", ".join(x for x in (r["town"], r["region"]) if x)
    for x in lamanie(miejsce, 30, 500, 510)[:2]:
        pisz(d, 56, y - px * 1.08 + 58, x, 30, 500)
        y += 38
    pisz(d, 56, 574, "snowalert.pl", 34, 800, YELLOW)
    podpis = "© OpenStreetMap"
    pisz(d, 580 - szer(podpis, 18, 400), 572, podpis, 18, 400)
    return im


def zapisz(praca):
    r, punkty, granice = praca
    obrazek(r, punkty, granice).save(STRONA / f"podglad/{r['id']}.jpg", quality=84, optimize=True)


def main():
    o = json.loads((STRONA / "osrodki.json").read_text(encoding="utf-8"))
    R = [dict(zip(o["kolumny"], v)) for v in o["osrodki"]]
    punkty = [(r["lon"], r["lat"]) for r in R]
    (STRONA / "podglad").mkdir(exist_ok=True)
    with ProcessPoolExecutor() as pula:
        list(pula.map(zapisz, ((r, punkty, o["granice"]) for r in R), chunksize=20))
    print(f"Obrazki: {len(R)}")


if __name__ == "__main__":
    main()

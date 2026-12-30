#!/usr/bin/env python3
"""Codzienne sprawdzenie: świeży śnieg + mróz + dobra pogoda w ośrodkach z osrodki.csv.

Prognoza: ECMWF IFS (~9 km) z publicznego archiwum Open-Meteo na AWS S3.
Wymaga: pip install omfiles fsspec s3fs numpy pandas
Użycie: sprawdz_snieg.py [--podglad | --strona]
  --podglad  nie zapisuje wyslane.json
  --strona   zapisuje tylko strona/prognoza.json; kończy się błędem, gdy prognoza jest niepełna lub stara
Zapisuje prognoza.json (dla strony) i wypisuje JSON z nowymi alertami.
"""
import csv, json, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import fsspec, numpy as np, omfiles

HERE = Path(__file__).resolve().parent
TZ = ZoneInfo("Europe/Warsaw")
BASE = "openmeteo/data/ecmwf_ifs/"
CHUNK = 504  # godzin w jednym pliku
S3 = fsspec.filesystem("s3", anon=True)
VARS = ["temperature_2m", "precipitation", "cloud_cover", "wind_gusts_10m"]


def grid_index(lat, lon):
    """Najbliższy punkt siatki O1280 (wiersze od północy, 20+4i punktów w wierszu)."""
    best = None
    row = (90 - lat) / 180 * 2560 - 0.5
    for i in range(max(0, int(row) - 1), int(row) + 3):
        n = 20 + 4 * i
        glat = 90 - (i + 0.5) * 180 / 2560.5
        j = round(lon / 360 * n) % n
        d = (glat - lat) ** 2 + ((j * 360 / n - lon) * np.cos(np.radians(lat))) ** 2
        if best is None or d < best[0]:
            best = (d, 2 * i * (i + 9) + j)  # suma 20+4k dla k<i = 2i(i+9)
    return best[1]


def read(path, idx, t0=None, t1=None):
    r = omfiles.OmFileReader.from_fsspec(S3, path)
    if t0 is None:
        return r[0, idx]
    return r[0, idx, t0:t1]


def series(var, points, start_h, end_h, pool):
    out = {p: [] for p in points}
    for c in range(start_h // CHUNK, (end_h - 1) // CHUNK + 1):
        a, b = max(start_h, c * CHUNK) - c * CHUNK, min(end_h, (c + 1) * CHUNK) - c * CHUNK
        r = omfiles.OmFileReader.from_fsspec(S3, f"{BASE}{var}/chunk_{c}.om")
        for p, v in zip(points, pool.map(lambda p: r[0, p, a:b], points)):
            out[p].append(np.asarray(v).ravel())
    return {p: np.concatenate(v) for p, v in out.items()}


def km(start, r):
    """Odległość w linii prostej od config.json -> start: [lat, lon]; None, gdy brak startu."""
    if not start:
        return None
    a, b = np.radians(start), np.radians([float(r["lat"]), float(r["lon"])])
    h = np.sin((b[0] - a[0]) / 2) ** 2 + np.cos(a[0]) * np.cos(b[0]) * np.sin((b[1] - a[1]) / 2) ** 2
    return round(float(12742 * np.arcsin(np.sqrt(h))))


def target_days(today, holiday_end=None):
    """Za 2 dni i najbliższy weekend; w czasie urlopu także każdy dzień do jego końca (najwyżej 7 dni naprzód)."""
    sat = today + timedelta(days=(5 - today.weekday()) % 7)
    if today.weekday() == 6:
        sat = today + timedelta(days=6)
    days = {today + timedelta(days=2), sat, sat + timedelta(days=1)}
    if holiday_end:
        days |= {d for d in (today + timedelta(days=k) for k in range(1, 8)) if d <= holiday_end}
    return sorted(d for d in days if d > today)


def main():
    site = "--strona" in sys.argv
    preview = site or "--podglad" in sys.argv
    cfg = json.loads((HERE / "config.json").read_text())
    resorts = list(csv.DictReader(open(HERE / "osrodki.csv", encoding="utf-8")))
    now = datetime.now(TZ)
    today = now.date()
    days = [today + timedelta(days=k) for k in range(1, 8)]
    holiday = date.fromisoformat(cfg["urlop_do"]) if cfg.get("urlop_do") else None
    if holiday and holiday <= today:
        holiday = None
    n0, n1 = cfg["nocna_godziny"]
    win = cfg["okno_sniegu_h"]
    h0, h1 = cfg["godziny_jazdy"]
    hour = lambda d, h: int(datetime(d.year, d.month, d.day, h, tzinfo=TZ).timestamp() // 3600)
    start, end = hour(days[0], h0) - win, hour(days[-1], max(h1, n1)) + 1
    idx = [grid_index(float(r["lat"]), float(r["lon"])) for r in resorts]
    points = sorted(set(idx))
    with ThreadPoolExecutor(24) as pool:
        hs = omfiles.OmFileReader.from_fsspec(S3, BASE + "static/HSURF.om")
        elev = dict(zip(points, pool.map(lambda p: float(np.ravel(hs[0, p])[0]), points)))
        data = dict(zip(VARS, (series(v, points, start, end, pool) for v in VARS)))
    meta = json.loads(S3.cat(BASE + "static/meta.json"))
    run = datetime.fromtimestamp(meta["last_run_initialisation_time"], timezone.utc)

    targets = target_days(today, holiday)
    night_days = [d for d in days if d <= today + timedelta(days=2) or (holiday and d <= holiday)]
    rows, hits, night, near_miss = [], [], [], {}
    for r, p in zip(resorts, idx):
        mid = (int(r["elev_bottom"]) + int(r["elev_top"])) / 2
        t = data["temperature_2m"][p] - 0.0065 * (mid - max(elev[p], 0))
        pr = np.maximum(data["precipitation"][p], 0)
        snow = pr * np.clip((1.5 - t) / 1.5, 0, 1)  # 1 mm wody = ok. 1 cm śniegu; powyżej 1,5 °C deszcz
        fc = []
        for d in days:
            a, b = hour(d, h0) - start, hour(d, h1) - start
            v = [snow[a - win:a].sum(), t[a:b + 1].max(), data["cloud_cover"][p][a:b + 1].mean(),
                 data["wind_gusts_10m"][p][a:b + 1].max() * 3.6, pr[a + 1:b + 1].sum()]
            if not np.isfinite(v).all():
                fc.append(None)
                continue
            ok = [v[0] >= cfg["min_swiezy_snieg_cm"], v[1] < cfg["max_temperatura_c"],
                  v[2] <= cfg["max_zachmurzenie_proc"] and v[3] <= cfg["max_poryw_kmh"]
                  and v[4] <= cfg["max_opad_w_dzien_mm"]]
            fc.append([round(float(v[0])), round(float(v[1]), 1), round(float(v[2])), round(float(v[3])),
                       round(float(v[4]), 1), int(all(ok))])
            dist = km(cfg.get("start"), r)
            na, nb = hour(d, n0) - start, hour(d, n1) - start
            nv = [snow[na - win:na].sum(), t[na:nb + 1].max(), data["wind_gusts_10m"][p][na:nb + 1].max() * 3.6, pr[na + 1:nb + 1].sum()]
            nok = (int(r["lit_runs"]) > 0 and nv[0] >= cfg["min_swiezy_snieg_cm"] and nv[1] < cfg["max_temperatura_c"]
                   and nv[2] <= cfg["max_poryw_kmh"] and nv[3] <= cfg["max_opad_w_dzien_mm"])
            fc[-1] += [round(float(nv[0])), round(float(nv[1]), 1), round(float(nv[2])), round(float(nv[3]), 1), int(nok),
                       int(ok[1] and ok[2])]  # mróz i pogoda bez progu śniegu: kolejne dni wyjazdu
            big = int(r["gondolas"]) + int(r["chairs"]) > 0
            info = {"id": r["id"], "dzien": d.isoformat(), "osrodek": r["name"], "kraj": r["country"],
                    "km_w_linii_prostej": dist, "meteoblue": r["meteoblue"]}
            if nok and d in night_days and dist is not None and dist <= cfg["nocna_max_km"]:
                night.append({**info, "krzesla_gondole": int(r["gondolas"]) + int(r["chairs"]), "trasy_km": float(r["pistes_km"]),
                              "snieg_cm": round(float(nv[0])), "temp_max_c": round(float(nv[1]), 1), "poryw_kmh": round(float(nv[2]))})
            if holiday and d <= holiday and big and not all(ok) and dist is not None and dist <= 300:
                # brakujące warunki: im mniej, tym lepiej; potem mróz, śnieg i wielkość
                rank = (sum(ok), bool(ok[1]), min(float(v[0]), 20) + min(float(r["pistes_km"]), 20))
                miss = [n for n, o in zip(("świeży śnieg", "mróz", "pogoda"), ok) if not o]
                near_miss.setdefault(d.isoformat(), []).append((rank, {**info, "brakuje": miss, "snieg_cm": round(float(v[0])),
                    "temp_max_c": round(float(v[1]), 1), "chmury_proc": round(float(v[2])), "poryw_kmh": round(float(v[3])), "opad_mm": round(float(v[4]), 1)}))
            if (all(ok) and d in targets and (big or not cfg["tylko_krzeslo_lub_gondola"])
                    and float(r["longest_run_km"]) >= cfg["min_najdluzsza_trasa_km"]):
                hits.append({"id": r["id"], "dzien": d.isoformat(), "osrodek": r["name"], "kraj": r["country"],
                             "miejscowosc": r["town"], "krzesla_gondole": int(r["gondolas"]) + int(r["chairs"]),
                             "trasy_km": float(r["pistes_km"]), "snieg_cm": round(float(v[0])),
                             "temp_max_c": round(float(v[1]), 1), "chmury_proc": round(float(v[2])),
                             "poryw_kmh": round(float(v[3])), "km_w_linii_prostej": km(cfg.get("start"), r), "meteoblue": r["meteoblue"]})
        rows.append([int(r["id"]), fc])

    missing = sum(f is None for _, fc in rows for f in fc)
    age = (now - run).total_seconds() / 3600
    if site and (missing or age > 24):
        sys.exit(f"Prognoza niepełna lub stara: brakuje {missing} wartości, wiek modelu {age:.1f} h")
    out = HERE / "strona" / "prognoza.json" if site else HERE / "prognoza.json"
    out.write_text(json.dumps(
        {"sprawdzono": now.isoformat(timespec="minutes"), "model": run.isoformat(timespec="minutes"),
         "dni": [d.isoformat() for d in days], "cele": [d.isoformat() for d in targets],
         "progi": cfg, "dane": rows}, separators=(",", ":"), ensure_ascii=False))
    if site:
        print(f"Zapisano {out}: {len(rows)} ośrodków, model {run.isoformat()}")
        return
    # Każdy ośrodek i dzień alarmuje raz; alert wysłany wcześniej niż 2 dni przed jest
    # dwa dni przed terminem sprawdzany ponownie: "potwierdzone" albo "odwolane".
    log = HERE / "wyslane.json"
    sent = json.loads(log.read_text()) if log.exists() else {}
    sent = {k: v for k, v in sent.items() if k.split("|")[0] >= today.isoformat()}
    now_ok = {f"{h['dzien']}|{h['id']}": h for h in hits}
    name = {r["id"]: r["name"] for r in resorts}
    near = (today + timedelta(days=2)).isoformat()
    new = [h for k, h in now_ok.items() if k not in sent]
    new.sort(key=lambda h: (h["dzien"], h["krzesla_gondole"] == 0, -h["trasy_km"]))
    due = [k for k, v in sent.items() if k.split("|")[0] <= near and not v["sprawdzony"]]
    held = [now_ok[k] for k in due if k in now_ok]
    held.sort(key=lambda h: (h["dzien"], h["krzesla_gondole"] == 0, -h["trasy_km"]))
    gone = [{"dzien": k.split("|")[0], "osrodek": name.get(k.split("|")[1], "?")} for k in due if k not in now_ok]
    night.sort(key=lambda h: (h["dzien"], h["krzesla_gondole"] == 0, h["km_w_linii_prostej"]))
    night_new = [h for h in night if f"{h['dzien']}|{h['id']}|noc" not in sent
                 or (holiday and h["dzien"] == days[0].isoformat())]
    daily = []
    if holiday:
        for d in days:
            if d <= holiday:
                iso = d.isoformat()
                good = sorted((h for h in hits if h["dzien"] == iso), key=lambda h: (h["krzesla_gondole"] == 0, h["km_w_linii_prostej"] or 0))
                miss = sorted(near_miss.get(iso, []), key=lambda x: x[0], reverse=True)
                daily.append({"dzien": iso, "spelnia": len(good), "najblizsze_spelniajace": good[:3],
                              "najblizej_warunkow": [] if good else [m[1] for m in miss[:2]]})
    if not preview:
        for h in night_new:
            sent[f"{h['dzien']}|{h['id']}|noc"] = {"wyslany": now.isoformat(timespec="minutes"), "sprawdzony": True}
        for k in due:
            sent[k]["sprawdzony"] = True
        for h in new:
            sent[f"{h['dzien']}|{h['id']}"] = {"wyslany": now.isoformat(timespec="minutes"),
                                                "sprawdzony": h["dzien"] <= near}
        log.write_text(json.dumps(sent, indent=0))
    print(json.dumps({"dni_docelowe": [d.isoformat() for d in targets], "model": run.isoformat(),
                      "wiek_modelu_h": round(age, 1), "brakujace_wartosci": missing,
                      "spelnia_teraz": len(hits), "nowe": len(new), "alerty": new,
                      "nocna_jazda": night_new, "urlop_do": holiday.isoformat() if holiday else None,
                      "urlop_dzien_po_dniu": daily, "potwierdzone": held, "odwolane": gone}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()

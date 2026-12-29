# Radar świeżego śniegu

Mapa i prognoza dla 990 ośrodków narciarskich w Polsce, Czechach, Słowacji i Austrii. Pokazuje, gdzie w ciągu 7 dni będzie naraz świeży śnieg, mróz i dobra pogoda.

**Strona:** https://aiprojectmanagersznurowski-afk.github.io/snow_alert/

## Kiedy ośrodek spełnia warunki

- co najmniej 5 cm śniegu w 48 godzin przed 9:00,
- od 9:00 do 16:00 stale poniżej 0 °C, średnie zachmurzenie do 60%, porywy do 50 km/h i najwyżej 1 mm opadu.

Nocna jazda ma te same progi od 17:00 do 21:00, bez zachmurzenia i tylko dla stoków oznaczonych jako oświetlone. Progi zmienisz w `config.json`.

## Jak to działa

GitHub Actions (`.github/workflows/strona.yml`) cztery razy dziennie pobiera prognozę, liczy warunki i publikuje stronę. Gdy prognoza jest niepełna lub starsza niż 24 godziny, zostaje poprzednia wersja.

| Plik | Zawartość |
| --- | --- |
| `strona/` | strona i dane ośrodków dla przeglądarki |
| `osrodki.csv` | baza ośrodków |
| `sprawdz_snieg.py` | pobranie prognozy i sprawdzenie warunków |
| `config.json` | progi |

Zmiany w `osrodki.csv` trzeba przenieść też do `strona/osrodki.json`.

## Uruchomienie u siebie

```sh
pip install -r requirements.txt
python sprawdz_snieg.py --strona
python -m http.server -d strona
```

## Ograniczenia

- Długości tras, liczby wyciągów i część nazw są przybliżone.
- Strona nie sprawdza, czy ośrodek jest otwarty.
- Odległości są liczone w linii prostej.
- GitHub może wyłączyć harmonogram po 60 dniach bez zmian w repozytorium. Włączysz go ponownie w zakładce Actions.

## Źródła danych

- Ośrodki, trasy i wyciągi: [Overture Maps](https://overturemaps.org), © OpenStreetMap contributors, licencja [ODbL](https://opendatacommons.org/licenses/odbl/). Obejmuje ona też `osrodki.csv` i `strona/osrodki.json`.
- Prognoza: ECMWF IFS przez [Open-Meteo](https://open-meteo.com), CC BY 4.0.
- Wysokości: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).

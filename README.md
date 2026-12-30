# Snow Alert: radar świeżego śniegu

Mapa i prognoza dla 990 ośrodków narciarskich w Polsce, Czechach, Słowacji i Austrii. Pokazuje, gdzie w ciągu 7 dni będzie naraz świeży śnieg, mróz i dobra pogoda.

**Strona:** [po polsku](https://aiprojectmanagersznurowski-afk.github.io/snow_alert/), [po angielsku](https://aiprojectmanagersznurowski-afk.github.io/snow_alert/en/)

## Kiedy ośrodek spełnia warunki

- co najmniej 5 cm śniegu w 48 godzin przed 9:00,
- od 9:00 do 16:00 stale poniżej 0 °C, średnie zachmurzenie do 60%, porywy do 50 km/h i najwyżej 1 mm opadu.

Nocna jazda ma te same progi od 17:00 do 21:00, bez zachmurzenia i tylko dla stoków oznaczonych jako oświetlone. Progi zmienisz w `config.json`.

## Jak to działa

GitHub Actions (`.github/workflows/strona.yml`) cztery razy dziennie pobiera prognozę, liczy warunki i publikuje stronę. Gdy prognoza jest niepełna lub starsza niż 24 godziny, zostaje poprzednia wersja.

| Plik | Zawartość |
| --- | --- |
| `strona/` | strona (`index.html`, `en/index.html`), teksty i logika (`app.js`), panel konta (`konto.js`) i dane ośrodków |
| `strona/start/`, `strona/en/start/` | strona startowa z pokazem na bieżącej prognozie; zapowiedź SMS-ów zmienia się w link do logowania po uzupełnieniu `konfiguracja.js` |
| `supabase/` | baza kont, funkcje `telefon` (kod SMS) i `wyslij` (codzienne alerty) |
| `testy/` | testy logiki alertów i reguł bazy |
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

## Konta i alerty SMS

Panel konta pojawia się dopiero po wpisaniu adresu i klucza publicznego projektu Supabase w `strona/konfiguracja.js`. Uruchomienie:

1. W projekcie Supabase zapisz adres projektu w Vault: `select vault.create_secret('https://REF.supabase.co', 'adres_projektu');`, a potem wykonaj migracje i wdróż obie funkcje bez sprawdzania JWT (sprawdzają dostęp same).
2. Włącz logowanie Google i dodaj adres strony do dozwolonych przekierowań.
3. Ustaw sekrety funkcji: `SMSAPI_TOKEN`, opcjonalnie `SMSAPI_NADAWCA`, `STRONA_URL` (z ukośnikiem na końcu), `LIMIT_SMS_DZIENNIE` i `SMSAPI_TEST=1` do prób bez wysyłki.

Alerty idą raz dziennie o 17:30 czasu polskiego, najwyżej jeden SMS na osobę. Link `?d=2027-01-02&o=1&s=3` otwiera dzień, ośrodek i filtr trzech dni jazdy z rzędu bez logowania, a `&n=1` nocną jazdę.

Użytkownik ustawia miejscowość (dowolną z `strona/miejscowosci.json`), promień 10-1000 km w linii prostej, kraje, rodzaj jazdy i długość wyjazdu (1-5 dni). W bazie jest tylko nazwa miejscowości i jej środek.

### Dni jazdy z rzędu

Pierwszy dzień musi spełniać wszystkie warunki. Kolejne dni liczą się, dopóki mieszczą się w progach mrozu, chmur, wiatru i opadów w ciągu dnia; próg świeżego śniegu już ich nie dotyczy. Gdy seria trwa do końca 7-dniowej prognozy, SMS pisze „min.”. Regułę liczą `seria()` w `supabase/functions/_shared/logika.ts` i `run()` w `strona/app.js`.

Przy długości „1 dzień lub więcej” alerty dotyczą pojutrza i najbliższego weekendu, a przy 2 i więcej wyjazdów zaczynających się dowolnego dnia prognozy. Jeden wyjazd to jeden alert.

Testy: `node --experimental-strip-types --test testy/logika.test.ts` oraz `psql -f testy/baza.sql` na pustej bazie.

## Logo i domena

Logo podmienisz w elemencie `class="logo"` w plikach HTML. Własną domenę ustawia się w Settings → Pages, ścieżki na stronie są względne.

## Ograniczenia

- Długości tras, liczby wyciągów i część nazw są przybliżone.
- Strona nie sprawdza, czy ośrodek jest otwarty.
- Odległości są liczone w linii prostej.
- GitHub może wyłączyć harmonogram po 60 dniach bez zmian w repozytorium. Włączysz go ponownie w zakładce Actions.

## Źródła danych

- Ośrodki, trasy i wyciągi: [Overture Maps](https://overturemaps.org), © OpenStreetMap contributors, licencja [ODbL](https://opendatacommons.org/licenses/odbl/). Obejmuje ona też `osrodki.csv` i `strona/osrodki.json`.
- Miejscowości w panelu alertów (`strona/miejscowosci.json`): [GeoNames](https://www.geonames.org), CC BY 4.0. Nazwy regionów i część nazw miast zmieniono na lokalne.
- Prognoza: ECMWF IFS przez [Open-Meteo](https://open-meteo.com), CC BY 4.0.
- Wysokości: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).

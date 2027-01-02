# Snow Alert: radar świeżego śniegu

Mapa i prognoza dla 990 ośrodków narciarskich w Polsce, Czechach, Słowacji i Austrii. Pokazuje, gdzie w ciągu 7 dni będzie naraz świeży śnieg, mróz i dobra pogoda.

**Strona:** [po polsku](https://snowalert.pl/), [po angielsku](https://snowalert.pl/en/)

## Kiedy ośrodek spełnia warunki

- co najmniej 5 cm śniegu w 48 godzin przed 9:00,
- od 9:00 do 16:00 stale poniżej 0 °C, średnie zachmurzenie do 60%, porywy do 50 km/h i najwyżej 1 mm opadu.

Nocna jazda ma te same progi od 17:00 do 21:00, bez zachmurzenia i tylko dla stoków oznaczonych jako oświetlone. Progi zmienisz w `config.json`.

## Sortowanie listy

- „Największe ośrodki” (domyślnie): najpierw spełniające warunki, potem według wyciągów i długości tras.
- „Najlepsze warunki”: najpierw komplet warunków w wybranym dniu, potem liczba spełnionych progów, a przy remisie ilość świeżego śniegu.
- „Najbliżej mnie”: w linii prostej od miasta z pola „Wyjazd z” albo od lokalizacji z przeglądarki, która nie jest zapisywana ani wysyłana.

Odległość od miasta lub lokalizacji jest przy każdym ośrodku w każdym sortowaniu. Zanim użytkownik poda punkt startu, w jej miejscu jest przycisk „Pokaż odległość”.

Filtr „Świeży śnieg” używa tylko progu śniegu z `config.json`, bez mrozu, chmur, wiatru i opadów. Pokazuje więc też ośrodki bez alertu, a nagłówek i przyciski dni liczą wtedy ośrodki ze śniegiem.

## Jak to działa

GitHub Actions (`.github/workflows/strona.yml`) cztery razy dziennie pobiera prognozę, liczy warunki i publikuje stronę w Cloudflare Pages (projekt `snowalert`). Stary adres na GitHub Pages przekierowuje na snowalert.pl (`przekierowanie/`, `.github/workflows/stary-adres.yml`). Gdy prognoza jest niepełna lub starsza niż 24 godziny, zostaje poprzednia wersja.

| Plik | Zawartość |
| --- | --- |
| `strona/` | strona (`index.html`, `en/index.html`), teksty i logika (`app.js`), panel konta (`konto.js`) i dane ośrodków |
| `strona/start/`, `strona/en/start/` | strona startowa z pokazem na bieżącej prognozie; zapowiedź SMS-ów zmienia się w link do logowania po uzupełnieniu `konfiguracja.js` |
| `neon/` | baza kont, funkcje `api` (konto, kod SMS i opłata za sezon) i `wyslij` (codzienne alerty) |
| `testy/` | testy logiki alertów i reguł bazy |
| `strona/udostepnij.js`, `functions/`, `podglady.py` | udostępnianie alertu: okno z grafiką na Story, podgląd linku, obrazki do podglądu |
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

Z udostępnianiem: `python podglady.py`, a potem `npx wrangler pages dev strona`.

## Udostępnianie

Przycisk „Udostępnij” jest przy każdym ośrodku (dla wybranego dnia), w ramce otwartej z linku i w historii alertów w panelu. Link `https://snowalert.pl/a/<id ośrodka>/<RRRR-MM-DD>` (`/noc` na końcu: nocna jazda, `/en/a/…`: po angielsku) obsługuje Cloudflare Pages Function z `functions/`. Zwraca Facebookowi tytuł, opis i obrazek, a człowieka od razu przenosi na mapę z tym ośrodkiem. Gdy ośrodek nie spełnia warunków, link i grafika pokazują prognozę z taką informacją, a nie alert. Link i grafika nie zawierają niczego o osobie, która udostępnia.

Strona internetowa nie może sama dodać linku do Instagram Story. Dlatego okno kopiuje link i przypomina o naklejce „Link”.

Test: `node --test testy/udostepnianie.test.mjs`.

## Konta i alerty SMS

Baza, logowanie i wysyłka działają w [Neon](https://neon.com) (projekt „Snow Alert”, Frankfurt):

- `neon/schemat.sql`: tabele. Sięgają do nich tylko funkcje, Data API jest wyłączone.
- `neon/api.ts`: logowanie przez Google, ustawienia, numer telefonu, usunięcie konta. Sesje są własne, a nie z Neon Auth, bo Safari blokuje ciasteczka między domeną strony a domeną Neon.
- `neon/wyslij.ts`: codzienne alerty, uruchamiane harmonogramem Neon.
- `neon/neon.ts`: opis funkcji i harmonogramu. Po każdej zmianie w `neon/` na `main` wdraża je `.github/workflows/neon.yml`.

Uruchomienie:

1. W konsoli Neon połącz projekt z tym repozytorium (Integrations → GitHub). Powstaną `NEON_API_KEY` i `NEON_PROJECT_ID`.
2. W Google Cloud utwórz klienta OAuth typu „Web application” z adresem powrotu `https://api.snowalert.pl/powrot`.
3. W GitHubie (Settings → Secrets and variables → Actions) dodaj sekrety `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` i `SMSAPI_TOKEN`. Opcjonalne zmienne: `SMSAPI_NADAWCA` (domyślnie „Snow Alert”), `SMSAPI_TEST=1` (próby bez wysyłki), `LIMIT_SMS_DZIENNIE`, `STRONA_URL` (z ukośnikiem na końcu).
4. Uruchom workflow „Neon”, a potem wpisz `https://api.snowalert.pl/` do `strona/konfiguracja.js`. Dopiero wtedy pojawi się panel konta.

Alerty idą raz dziennie o 17:30 czasu polskiego, najwyżej jeden SMS na osobę i tylko na polskie numery (+48). Link `?d=2027-01-02&o=1&s=3` otwiera dzień, ośrodek i filtr trzech dni jazdy z rzędu bez logowania, a `&n=1` nocną jazdę.

Użytkownik ustawia miejscowość (dowolną z `strona/miejscowosci.json`), promień 10-1000 km w linii prostej, kraje, rodzaj jazdy i długość wyjazdu (1-5 dni). W bazie jest tylko nazwa miejscowości i jej środek.

### Opłata za sezon

Mapa jest darmowa, a alerty SMS można sprzedawać za jednorazową opłatą za sezon przez Stripe Checkout (BLIK i karta). Cena, limit i daty są w `neon/oferta.ts`, a zakup, powiadomienia i zwroty w `neon/platnosci.ts`. Płatności są domyślnie wyłączone i wtedy nic się nie zmienia. Włącza je zmienna `PLATNOSCI`:

| `PLATNOSCI` | Działanie |
| --- | --- |
| `test` | zakup widzą tylko konta z sekretu `PLATNOSCI_TESTERZY` (e-maile po przecinku), działa wyłącznie klucz testowy |
| `tak` | alerty dostają tylko konta z opłaconym sezonem, działa wyłącznie prawdziwy klucz |
| `nie` | wyłączone; pusta wartość nie kasuje tej, którą wgrano wcześniej |

Uruchomienie: utwórz w bazie tabelę `platnosci` z `neon/schemat.sql`, w Stripe włącz BLIK i dodaj webhook `https://api.snowalert.pl/stripe` ze zdarzeniami `checkout.session.completed`, `checkout.session.expired` i `charge.refunded`, a potem zapisz sekrety `STRIPE_KLUCZ` i `STRIPE_WEBHOOK`. Zwrot zlecony w panelu Stripe, także częściowy, kończy dostęp do alertów.

Kody rabatowe zakłada się w Stripe (Coupons → Promotion codes), osobno w trybie testowym i prawdziwym, a klient wpisuje je na stronie płatności. Limit użyć, datę ważności i wyłączenie też ustawia się tam. Kod na 100% daje pełny dostęp bez płatności, a SMS-y i tak kosztują, więc zawsze ustaw mu limit użyć. Takiego zamówienia nie da się zwrócić w Stripe, dostęp kończy zmiana `stan` w tabeli `platnosci`.

Dane sprzedawcy i telefon (wymaga go art. 12 ust. 1 pkt 3 ustawy o prawach konsumenta) są w `strona/konfiguracja.js`. Przed ustawieniem `tak`: sprawdzenie regulaminu przez prawnika i włączone w Stripe e-maile z potwierdzeniem płatności.

### Dni jazdy z rzędu

Pierwszy dzień musi spełniać wszystkie warunki. Kolejne dni liczą się, dopóki mieszczą się w progach mrozu, chmur, wiatru i opadów w ciągu dnia; próg świeżego śniegu już ich nie dotyczy. Gdy seria trwa do końca 7-dniowej prognozy, SMS pisze „min.”. Regułę liczą `seria()` w `neon/logika.ts` i `run()` w `strona/app.js`.

Przy długości „1 dzień lub więcej” alerty dotyczą pojutrza i najbliższego weekendu, a przy 2 i więcej wyjazdów zaczynających się dowolnego dnia prognozy. Jeden wyjazd to jeden alert.

Testy: `npm ci --prefix neon`, `node --experimental-strip-types --test testy/logika.test.ts`, a na pustej bazie `psql -f testy/baza.sql` oraz `DATABASE_URL=... node --experimental-strip-types --test testy/neon.test.ts`.

## Logo i domena

Logo podmienisz w elemencie `class="logo"` w plikach HTML. Ścieżki na stronie są względne.

Domena snowalert.pl jest kupiona w home.pl, a jej DNS prowadzi Cloudflare:

- `snowalert.pl`: domena projektu Pages `snowalert`,
- `api.snowalert.pl`: CNAME do `fn-custom-domains.eu-central-1.aws.neon.tech` w trybie „DNS only”, zarejestrowany w Neon dla funkcji `api`.

Do publikacji strony potrzebne są sekrety GitHub Actions `CLOUDFLARE_API_TOKEN` (uprawnienie Account → Cloudflare Pages → Edit) i `CLOUDFLARE_ACCOUNT_ID`.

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

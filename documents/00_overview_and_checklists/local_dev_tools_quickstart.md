# OrchardLog / Sadownik+ - local dev tools quickstart

## Cel

Ten plik jest praktyczna sciaga do lokalnej pracy z narzedziami:

- `node`
- `pnpm`
- `docker`
- `supabase`

Ma zmniejszyc stres przed uruchamianiem komend.
Priorytetem jest prosty model:

- co jest bezpieczne do odpalania,
- co tylko sprawdza stan,
- co zmienia projekt,
- co warto uruchamiac najczesciej.

## Zasada ogolna

Najbezpieczniejszy podzial komend:

- `read-only`:
  - nic nie zmieniaja, tylko pokazuja stan
- `local project state`:
  - zmieniaja lokalne kontenery, cache albo lokalna baze developerska
- `project files`:
  - zmieniaja pliki repo, migracje albo lockfile

Jesli chcesz pracowac spokojnie, zaczynaj od komend `read-only`.

## 1. Sprawdzenie wersji narzedzi

Sprawdz wersje w biezacym srodowisku:

```bash
node --version
pnpm --version
docker --version
supabase --version
```

Wymagania Node i wersja pnpm sa zapisane w `package.json`.

## 2. Mental model - czego sie nie bac

Bezpieczne komendy diagnostyczne:

- `node --version`
- `pnpm --version`
- `docker --version`
- `supabase --version`
- `pnpm lint`
- `pnpm typecheck`
- `supabase status`
- `supabase db lint --local`
- `docker ps`

To sa komendy, ktore normalnie nie psuja projektu.
Najwyzej powiedza Ci, ze czegos brakuje albo cos nie dziala.

`pnpm test` obejmuje testy integracyjne i security, ktore zapisuja dane w
skonfigurowanej bazie. `pnpm test:e2e` takze mutuje dane. Przed uruchomieniem
potwierdz lokalny adres Supabase w konfiguracji srodowiska. Przed powrotem do
manual QA odtworz baseline przez `pnpm seed:baseline-reset`, a potem uruchom
`pnpm qa:baseline-status`.

Komendy, ktore zmieniaja tylko lokalne srodowisko developerskie:

- `pnpm install`
- `supabase start`
- `supabase stop`
- `supabase db reset`
- `docker compose up`
- `docker compose down`

One nie powinny popsuc repo, ale moga:

- pobrac obrazy,
- postawic kontenery,
- przebudowac lokalna baze,
- nadpisac lokalne dane developerskie.

Komendy, przy ktorych trzeba myslec uwazniej:

- `supabase db reset`
- `supabase migration up`
- `pnpm add ...`
- `pnpm remove ...`

One zmieniaja albo baze lokalna, albo pliki projektu.

## 3. Najkrotszy bezpieczny workflow

Jesli chcesz tylko wejsc do projektu i niczego nie zepsuc:

```bash
node --version
pnpm --version
supabase --version
docker --version
```

Jesli chcesz odpalic projekt lokalnie:

```bash
pnpm install
supabase start
pnpm dev
```

Potem otworz aplikacje w przegladarce:

- `http://localhost:3000`

Jesli aplikacja uruchomila sie poprawnie, w terminalu po `pnpm dev` powinienes zobaczyc adres lokalny, najczesciej:

- `Local: http://localhost:3000`

Jesli chcesz tylko sprawdzic, czy wszystko zyje:

```bash
supabase status
supabase db lint --local
docker ps
```

Jesli chcesz zatrzymac lokalny stack:

```bash
supabase stop
```

## 4. `node` - po co jest i co odpalac

`node` uruchamia runtime dla Next.js, narzedzi developerskich i skryptow JS/TS.

Najczestsze komendy:

```bash
node --version
node -p "process.version"
```

Kiedy uzywasz:

- sprawdzenie, czy runtime istnieje
- debug prostych rzeczy
- uruchamianie narzedzi, ktore sa pod spodem wywolywane przez `pnpm`

Na co uwazac:

- nie odpalaj losowych skryptow `node some-file.js`, jesli nie wiesz co robia
- w codziennej pracy zwykle wystarczy Ci `pnpm`, nie surowy `node`

## 5. `pnpm` - glowny menedzer projektu

`pnpm` sluzy do:

- instalacji zaleznosci
- uruchamiania skryptow z `package.json`
- dodawania lub usuwania paczek

Najwazniejsze komendy:

```bash
pnpm install
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm seed:baseline-users
pnpm seed:baseline-sql
pnpm seed:baseline-reset
pnpm seed:large-plot-fixture
pnpm qa:baseline-status
```

Znaczenie:

- `pnpm install`
  - pobiera zaleznosci
  - aktualizuje `node_modules`
  - moze zaktualizowac lockfile, jesli zaleznosci sie zmienily
- `pnpm dev`
  - odpala aplikacje developersko
  - to jest normalna, bezpieczna komenda do pracy
- `pnpm build`
  - sprawdza, czy projekt przechodzi produkcyjny build
- `pnpm lint`
  - sprawdza jakosc kodu
- `pnpm typecheck`
  - sprawdza typy TypeScript
- `pnpm test`
  - uruchamia testy automatyczne projektu
  - dla testow integracyjnych wymaga dzialajacego lokalnego Supabase
- `pnpm seed:baseline-users`
  - tworzy albo aktualizuje lokalne konta `auth.users` potrzebne do referencyjnego seedu
  - ustawia wspolne haslo lokalne dla tych kont
  - nie odpala jeszcze samego SQL seedu
- `pnpm seed:baseline-sql`
  - odpala `supabase/seeds/001_baseline_reference_seed.sql` przez `docker exec ... psql` w lokalnym kontenerze bazy
  - zaklada, ze wymagane konta `auth.users` sa juz gotowe
- `pnpm seed:baseline-reset`
  - robi pelny lokalny rebuild baseline: reset bazy, bootstrap `auth.users`, odpalenie SQL seedu
  - to jest najszybsza komenda, gdy chcesz odtworzyc referencyjny dataset od zera
- `pnpm seed:large-plot-fixture`
  - uruchamiaj po `pnpm seed:baseline-reset`
  - dodaje lokalny, deterministyczny orchard `PERF` z dzialkami `PERF-500`, `PERF-1500`, `PERF-MIX` i `PERF-LONG-ROW`
  - dodaje tez 183 rekordy harvest dla sezonu 2026 do pomiarow raportow i `/harvests`
  - plot detail routes uzywaja UUID: `PERF-1500` to `/plots/92000000-0000-4000-8000-000000000002`
  - `PERF-LONG-ROW` to `/plots/92000000-0000-4000-8000-000000000004`
  - sluzy tylko do pomiarow wydajnosci large plots; nie jest czescia canonical baseline
  - cleanup: uruchom ponownie `pnpm seed:baseline-reset`
- `pnpm qa:baseline-status`
  - sprawdza, czy baseline auth users i referencyjne dane seedowe sa gotowe do manual QA
  - zwraca niezerowy exit code, jesli baseline nie jest jeszcze kompletny
  - podpowiada kolejny krok: bootstrap kont, rerun SQL seedu albo start smoke passa
  - ignoruje lokalny orchard performance fixture `PERF`, ale nadal wykrywa zabrudzenia canonical baseline
  - odczytuje tabele stronicami w stabilnej kolejnosci `id`, wiec dane `PERF` albo dane testowe powyzej limitu strony API nie ukrywaja rekordow baseline
  - jesli widzisz liczby wieksze od referencyjnych w canonical baseline, narzedzie zasugeruje `pnpm seed:baseline-reset`, bo lokalna baza jest zabrudzona po testach albo recznej pracy

Najbezpieczniejszy zestaw po zmianach:

```bash
pnpm lint
pnpm typecheck
pnpm test
```

Najpraktyczniejszy zestaw do seeded QA:

```bash
pnpm seed:baseline-reset
pnpm qa:baseline-status
```

Kiedy uwazac:

```bash
pnpm add <package>
pnpm remove <package>
```

To zmienia zaleznosci projektu.

## 6. `docker` - kontenery lokalne

W tym projekcie `docker` jest glownie potrzebny dlatego, ze lokalny stack `supabase` dziala na kontenerach.

Najwazniejsze komendy:

```bash
docker --version
docker ps
docker ps -a
docker logs <container_name>
```

Znaczenie:

- `docker ps`
  - pokazuje dzialajace kontenery
- `docker ps -a`
  - pokazuje wszystkie kontenery, takze zatrzymane
- `docker logs <container_name>`
  - pokazuje logi konkretnego kontenera

Przykladowe bezpieczne diagnozy:

```bash
docker ps
docker logs supabase_db_Orchard_v3
```

Komendy bardziej „stanotworcze”:

```bash
docker stop <container_name>
docker start <container_name>
docker rm <container_name>
```

Ich nie odpalaj bez potrzeby, jesli nie wiesz, po co to robisz.

## 7. `supabase` - najwazniejsze lokalnie

To jest Twoje glowne CLI do lokalnej bazy, auth i migracji.

Najczesciej uzywane komendy:

```bash
supabase start
supabase status
supabase stop
supabase db reset
supabase db lint --local
```

Znaczenie:

- `supabase start`
  - stawia lokalny stack Supabase w Dockerze
  - uruchamia lokalna baze, Studio, API i pozostale serwisy
- `supabase status`
  - pokazuje, czy stack dziala i na jakich portach
- `supabase stop`
  - zatrzymuje lokalny stack
- `supabase db reset`
  - resetuje lokalna baze
  - odpala migracje od nowa
  - zwykle seeduje dane, jesli projekt jest tak skonfigurowany
- `supabase db lint --local`
  - sprawdza lokalny schema package, funkcje i polityki pod typowe problemy SQL / RLS
  - nic nie zmienia w repo ani danych

Najbezpieczniejszy codzienny zestaw:

```bash
supabase status
supabase db lint --local
supabase start
supabase stop
```

Komenda, przy ktorej trzeba miec swiadomosc:

```bash
supabase db reset
```

To jest bezpieczne dla lokalnego developmentu, ale:

- usuwa lokalne dane developerskie,
- odtwarza schema od zera,
- moze zrestartowac Ci caly lokalny stan testowy.

## 8. Polecany workflow dla tego repo

### Pierwsze wejscie

```bash
pnpm install
supabase start
pnpm dev
```

Potem w przegladarce otworz:

- `http://localhost:3000`

Jesli chcesz podgladac baze i Auth w Supabase Studio, otworz:

- `http://127.0.0.1:54323`

### Sprawdzenie, czy projekt jest zdrowy

```bash
pnpm lint
pnpm typecheck
pnpm test
supabase status
supabase db lint --local
```

Jesli sama aplikacja ma sie uruchomic i byc widoczna w przegladarce, najwazniejsza komenda jest:

```bash
pnpm dev
```

### Po zmianach w migracjach

```bash
supabase db reset
supabase status
```

### Po wiekszej zmianie w aplikacji

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

### Gdy chcesz widziec pelniejsze logi testow

```bash
pnpm test -- --reporter=verbose
```

Jesli chcesz zapisac log testow do pliku:

```bash
pnpm test -- --reporter=verbose 2>&1 | tee vitest.log
```

Wtedy log znajdziesz w pliku:

- `vitest.log`

Wazne:

- w aktualnym repo jest skrypt `pnpm test`
- domyslnie logi testow sa wypisywane tylko w terminalu, nie zapisuja sie automatycznie do osobnego pliku

## 9. Jak myslec o `supabase db reset`

To nie jest „straszna” komenda.
Dla developmentu to jest normalne narzedzie do:

- odtworzenia bazy,
- sprawdzenia migracji od zera,
- upewnienia sie, ze seed dziala.

Najprostsza zasada:

- jesli testujesz migracje albo seed, `supabase db reset` jest OK
- jesli masz lokalne dane, ktorych nie chcesz stracic, najpierw sie zatrzymaj

## 10. Jak sprawdzac, czy localhost dziala

Najczestsze lokalne punkty:

- aplikacja Next.js:
  - zwykle `http://localhost:3000`
- Supabase Studio:
  - zwykle `http://127.0.0.1:54323`
  - albo `http://localhost:54323`

Do szybkiej diagnozy:

```bash
supabase status
curl -I http://127.0.0.1:54323
curl -I http://localhost:54323
```

Jesli `supabase status` pokazuje dzialajace uslugi, a przegladarka dziala, to wszystko jest w porzadku.

Najprostszy test aplikacji:

1. uruchom `pnpm dev`
2. wejdz na `http://localhost:3000`
3. sprawdz, czy laduje sie strona logowania, rejestracji albo redirect aplikacji

## 11. Komendy, ktore polecam Ci zapamietac

Minimalne:

```bash
pnpm install
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
supabase start
supabase status
supabase stop
supabase db reset
docker ps
```

## 12. Szybka sciaga - 5 komend na start dnia

```bash
node --version
pnpm --version
supabase status
docker ps
pnpm dev
```

Po co:

- sprawdzasz, czy runtime i narzedzia zyja
- widzisz, czy lokalny stack Supabase jest uruchomiony
- odpalasz aplikacje developersko

## 13. Szybka sciaga - 5 komend do sprawdzenia czy wszystko dziala

```bash
supabase status
docker ps
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Po co:

- potwierdzasz dzialanie lokalnych uslug
- sprawdzasz jakosc kodu
- sprawdzasz typy
- sprawdzasz, czy aplikacja sklada sie produkcyjnie

## 14. Szybka sciaga - 5 komend, ktorych uzywac ostroznie

```bash
supabase db reset
pnpm add <package>
pnpm remove <package>
docker stop <container_name>
docker rm <container_name>
```

Dlaczego ostroznie:

- `supabase db reset`
  - usuwa lokalny stan bazy i buduje go od nowa
- `pnpm add` / `pnpm remove`
  - zmieniaja zaleznosci projektu
- `docker stop` / `docker rm`
  - zmieniaja stan lokalnych kontenerow i moga zatrzymac uslugi, na ktorych pracujesz

## 15. Diagnoza dostepu do lokalnego stacku

Dostep do Dockera i portow localhost zalezy od biezacego srodowiska; nie zakladaj
ograniczen na podstawie poprzednich sesji. Sprawdz `docker ps`, `supabase status`
i `pnpm qa:baseline-status`. Oddziel blad uruchomienia uslug od bledu migracji
lub niespojnosci seedu.

Jesli reset zatrzyma sie na `Initialising schema` przed migracjami projektu,
sprawdz logi lokalnych kontenerow. `supabase db reset --local --no-seed --debug`
moze pomoc w diagnozie; debug logi zachowaj lokalnie, bo moga zawierac dane
polaczenia. Po udanym resecie wykonaj bootstrap kont i seed SQL albo ponownie
pelny workflow `pnpm seed:baseline-reset`.

GitHub Actions uruchamia wlasny lokalny Supabase na runnerze i pobiera z niego
adres oraz klucze testowe. Przed `pnpm test` sprawdza schema przez
`supabase db lint --local --fail-on error`, a nastepnie odtwarza i sprawdza
baseline. Testy Playwright uruchamiamy poleceniem `pnpm test:e2e` jako czesc
lokalnego gate'u.

## 16. Najprostsza rekomendacja na teraz

Jesli chcesz spokojnie sprawdzic wszystko sam:

```bash
supabase status
docker ps
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm dev
```

To jest dobry, bezpieczny zestaw startowy do codziennej pracy.

# Tree inventory import - test scenarios

Scenariusze opisuja obecny kontrakt i przypadki do regresji. Testy powiazane
z wdrozonymi scenariuszami sa wskazane w [release readiness](./phase_10_release_readiness.md).

## Istniejace testy i fixture do ponownego uzycia

Najblizsze obecnemu importerowi sa:

- `tests/unit/phase6-tree-batch-validation.spec.ts` - walidacje batch input, deactivate input i PVO prefill.
- `tests/integration/tree-batch-operations.spec.ts` - preview/confirm, conflict detection, `planted_batch_id`, bulk deactivate.
- `tests/security/tree-batch-rls.spec.ts` - owner/worker/outsider dla batch create/deactivate.
- `tests/e2e/tree-batch-and-export.spec.ts` - browser flow bulk create/deactivate i export.
- `tests/e2e/plot-visual-operations.spec.ts` - PVO selection, empty inferred positions, large plot focused row.
- `tests/unit/plot-visual-grid.spec.ts` - grouping, duplicate active locations, empty inferred positions, filters.
- `tests/unit/plot-tree-scale.spec.ts` - scale classes, duplicate active location behavior.
- `tests/integration/plot-tree-scale-profile.spec.ts` i `tests/integration/plot-visual-row-detail.spec.ts` - large/focused plot read models.
- `tests/integration/variety-locations-report.spec.ts` - active tree variety location reporting.
- `tests/security/core-orchard-structure-rls.spec.ts`, `activity-management-rls.spec.ts`, `harvest-management-rls.spec.ts` - RLS patterns.

Fixture:

- `pnpm seed:baseline-reset` -> `pnpm qa:baseline-status` jako baseline workflow.
- `scripts/shared/baseline-seed.mjs` - role owner/worker/outsider/super_admin/empty owner i expected counts.
- `supabase/seeds/001_baseline_reference_seed.sql` - MAIN/SOUTH/EMPTY orchards, plots, varieties, trees.
- `supabase/seeds/010_large_plot_performance_fixture.sql` - PERF 500/1500/MIX/LONG-ROW.

## Unit tests

### Parser XLSX

- Odrzuca plik bez `METADANE`.
- Odrzuca nieznany `xlsx_contract_version` albo
  `canonical_contract_version`.
- Raportuje brak wymaganej kolumny z `sheet`, `row`, `column`.
- Zachowuje `raw_value` dla komorek tekstowych, liczbowych, dat i pustych.
- Rozroznia pusta komorke od jawnego `UNKNOWN`.
- Nie wykonuje DB calls.

### Normalizacja segmentow

- Jeden rzad i jedna odmiana: segment `1-10` daje 10 pozycji.
- Wiele odmian w jednym rzedzie: segmenty `1-10`, `11-25`, `26-50` nie koliduja.
- Rozne gatunki w jednym rzedzie: dozwolone, jesli varieties/species match.
- `from_position > to_position` daje error.
- Pozycje 1, 2, 3, 7, 8 sa dozwolone i daja `ROW_POSITION_GAP`.
- Pierwsza opisana pozycja moze miec numer wyzszy niz 1.
- Nakladajace sie segmenty w tym samym `plot,row,position` daja error przed DB.
- Nakladajace sie segmenty z innym `section_name` nadal daja error dla obecnego modelu unique.

### Wyjatki

- `missing_tree` w srodku segmentu usuwa pozycje z planned create.
- `different_variety` nadpisuje species/variety dla jednej pozycji.
- `different_variety` z jawnym `unknown` i pustymi `variety_name` oraz
  `variety_id` daje `variety.status=unknown` tylko dla tej pozycji. Podglad
  automatycznie akceptuje grupe, a confirm zapisuje drzewo z `variety_id=null`.
  Pozostale pozycje zachowuja odmiane segmentu.
- `different_variety` z `known` i pustymi danymi odmiany oraz pozostale
  wyjatki bez danych nowej odmiany dziedzicza odmiane segmentu, jezeli
  tworza drzewo.
- `different_variety` z `uncertain` i podana nazwa tworzy kandydata, ktory
  blokuje confirm do decyzji `owner` lub `super_admin`, takze przy sugestii
  istniejacej odmiany.
- `condition_override` nadpisuje status dla jednej pozycji.
- `dead_tree` tworzy drzewo w stanie `critical`.
- Wyjatek poza zakresem segmentu daje error. `replacement` moze opisac
  pojedyncze drzewo poza segmentem i wlicza sie do limitu expanded positions.
- Dwa wyjatki na tej samej pozycji daja `CONFLICTING_EXCEPTIONS`.

### Slowniki i matching

- Preview korzysta z `variety_id` tylko wtedy, gdy ID wskazuje dostepna
  odmiane w active orchard. Porownuje tez gatunek tej odmiany.
- Bez pasujacego ID preview probuje dopasowac `known` wedlug gatunku i nazwy
  z aktywnego katalogu.
- Brak aktualnego dopasowania dla `known` daje `VARIETY_NOT_FOUND`.
- Unknown variety z `variety_confidence=unknown` mapuje do `variety_id=null`.
- Literowka w nazwie `known` bez pasujacego ID daje `VARIETY_NOT_FOUND`.
- Dopasowanie nazwy traktuje `Szampion` i `szampion` jako taka sama wartosc.
- Diacritics variation (`Szampion` vs `Sampion`) nie jest auto-merged bez alias policy.
- Species mismatch dla variety daje error.

### Daty i stan

- Dokladne `planted_at` mapuje sie do date.
- `planted_year` i `planted_year_from/to` pozostaja danymi import-only, a confirm
  moze dopisac je do `notes`.
- `condition_status=removed` tworzy rekord z `is_active=false`.
- `location_verified` domyslnie false, jesli puste.

### Hashing

- Ten sam plik daje taki sam hash zrodla. Sciezka uploadu zapisuje ten sam
  hash w `file_hash` i `normalized_hash`. Zmiana bajtow XLSX, w tym
  formatowania, moze zmienic obie wartosci.

## Database / integration tests

### Preview against current DB

- Preview wykrywa aktywne drzewo w importowanej lokalizacji.
- Preview nie blokuje inactive/removed historical tree w tej samej lokalizacji, ale pokazuje context.
- Konflikt i kontekst sa wykrywane po przekroczeniu pierwszej strony odczytu
  istniejacych drzew.
- Preview odrzuca `plot_id` z innego orchard.
- Pobranie szablonu i preview odrzucaja zarchiwizowana dzialke.
- Preview dopuszcza `rows` i odrzuca `mixed` oraz `irregular`.
- Preview uzywa odmian dostepnych w active orchard.
- Preview liczy projected created tree count po uwzglednieniu `missing_tree`.
- Blokujacy blad po przekroczeniu limitu widocznych diagnostyk nadal
  blokuje confirm i jest widoczny na poczatku listy.

### Confirm transaction

- Confirm tworzy wszystkie drzewa w jednej transakcji.
- Jeden konflikt DB w trakcie confirm powoduje rollback calego importu.
- Confirm ponownie wykrywa konflikt, ktory pojawil sie po preview.
- Archiwizacja dzialki po preview blokuje confirm i wycofuje wszystkie
  zapisy transakcji. Po przywroceniu dzialki mozna ponowic confirm, jesli
  pozostale warunki nadal sa spelnione.
- Confirm zapisuje powiazanie staging position i utworzonego drzewa w
  `inventory_import_created_trees`.
- Confirm nie tworzy drzew dla `missing_tree`.
- Confirm poprawnie materializuje `different_variety`.
- Confirm zachowuje `notes` z import-only planted year range.
- Confirm nie zmienia istniejacych drzew, gdy import jest incremental create.

### Staging model

Te scenariusze dotycza aktualnego staging/audit modelu:

- Upload tworzy `inventory_imports` oraz source rows, candidates i positions.
- Ponowny upload tego samego pliku tworzy osobny preview z aktualna
  walidacja konfliktow.
- Ponowny confirm zatwierdzonego importu z aktualnym tokenem i wersja
  zwraca utrwalony raport.
- Staging rows sa orchard-scoped i RLS protected.
- Final report jest dostepny tylko dla uprawnionych czlonkow orchard.
- Stan `expired` nie pozwala na confirm. MVP nie ma automatycznego wygaszania.

## RLS tests

### Owner

- Owner moze wygenerowac template dla swojego orchard.
- Owner moze upload/preview.
- Owner moze confirm.
- Owner nie moze confirmowac importu z `plot_id` innego orchard.

### Worker

- Worker moze pobrac template.
- Worker moze upload/preview.
- Worker nie moze rozstrzygac candidate groups ani confirmowac importu.
- Worker nie moze wykonac account export; regresja istniejacej polityki.

### Super admin

- Super admin z active orchard moze przygotowac preview, rozstrzygnac
  kandydatow i zatwierdzic import.
- Brak active orchard blokuje przejscie do operacyjnego importu.

### Outsider

- Outsider nie moze pobrac slownikow plot/varieties.
- Outsider nie moze preview z cudzym `plot_id`.
- Outsider nie moze confirm.
- Outsider nie widzi staging/final reports.

### Revoked/invited membership

- `status=invited` nie daje dostepu.
- `status=revoked` nie daje dostepu.
- Zmiana membership miedzy preview i confirm blokuje confirm.

## API / server action tests

- Upload endpoint/server action wymaga auth.
- Upload odrzuca plik powyzej 5 MiB. Server Action dopuszcza narzut multipart
  w granicach limitu calego zadania.
- Upload odrzuca nie-XLSX albo nieobslugiwany MIME/extension.
- Parse errors zwracaja structured errors bez stack trace.
- Preview response ma summary, errors, warnings i normalized counts.
- Confirm wymaga `import_id`, `confirm_token` i aktualnego `confirm_version`.
- Confirm revalidates active orchard and current DB state.
- Confirm zwraca final report z `created_trees`, `created_varieties`,
  `unknown_variety_trees` i `missing_positions`; updated/skipped/deactivated
  counts sa future-scope dla update importu.
- Bledy DB unique sa mapowane na przyjazne `TREE_LOCATION_CONFLICT`.
- Bledy RLS nie ujawniaja istnienia cudzych plot/variety/tree IDs.
- Server action nie ufa `orchard_id` z formularza.

## E2E tests

### Full-cycle XLSX import acceptance

Implemented in `tests/e2e/tree-inventory-import-full-cycle.spec.ts`.

- Register a fresh user and create the first orchard through onboarding.
- Verify the new orchard dashboard empty state.
- Create one `rows` plot through `/plots/new`.
- Download the live `/trees/import` XLSX template for that plot.
- Fill the template from
  `tests/fixtures/tree-inventory-import/e2e-full-cycle.ts` using the shared
  workbook builder.
- Attach the generated XLSX to Playwright artifacts.
- Upload through the browser UI and assert preview summary counts:
  total positions, planned records, missing positions, active conflicts,
  new-candidate positions, unknown positions, grouped candidates, unresolved
  candidates and diagnostics.
- Resolve two `new_candidate` groups with `create_new`.
- Keep the `unknown` group through the current automatic `accepted_unknown`
  behavior.
- Confirm the import and assert created trees, created varieties,
  unknown-variety trees and missing positions.
- Verify `/trees` filtered by the new plot, including the missing position not
  appearing as a tree.
- Verify `/plots/[plotId]` renders the PVO grid, active markers, one inferred
  empty marker and an imported tree detail panel.
- Verify `/reports/variety-locations` for both created varieties and confirm
  the unknown-variety tree is not included in those variety reports.

### Happy path

- Owner loguje sie, wybiera orchard, generuje template dla plot.
- Uploaduje plik: jeden rzad, jedna odmiana.
- Preview pokazuje liczbe drzew i brak bledow.
- Confirm tworzy drzewa.
- `/trees` pokazuje nowe rekordy.
- Plot detail/PVO pokazuje nowe markery albo scale overview.
- Variety locations report uwzglednia aktywne drzewa.

### Multi-segment row

- Plik ma jeden rzad, kilka odmian i jeden `missing_tree`.
- Preview pokazuje segmenty, missing position i projected counts.
- Confirm tworzy drzewa z poprawnymi varieties, z pominieciem missing.

### Exceptions

- Plik ma dosadzenie innej odmiany w srodku segmentu.
- Plik ma weak/critical condition override.
- UI pokazuje efekt wyjatkow w liczbach preview i diagnostyce.
- Confirm materializuje wynik zgodnie z kontraktem.

### Conflicts

- W DB istnieje aktywne drzewo na importowanej pozycji.
- Preview blokuje confirm albo confirm blokuje po revalidation.
- Uzytkownik widzi plot/row/position i istniejace drzewo.

### Unknown varieties

- `unknown` jest przyjmowane automatycznie z `variety_id=null`.
- `uncertain` i `new_candidate` wymagaja rozstrzygniecia przed confirm.
- Brak dopasowania odmiany zadeklarowanej jako `known` daje blad.

### Permissions

- Worker pobiera szablon i przygotowuje preview. Rozstrzyganie kandydatow
  i confirm wymagaja `owner` lub `super_admin`.
- Outsider dostaje access denied.
- Zmiana active orchard/cookie przed confirm blokuje confirm.

### Large plot

- Import do 1k expanded positions pokazuje preview bez zamrozenia UI.
- Wieksze kwatery sa dzielone na mniejsze importy w MVP.
- Confirm odpowiada wynikiem transakcji.
- Po confirm `/plots/[plotId]` dobiera grid albo scale overview wedlug
  aktualnego profilu dzialki.

## Performance tests

### Parser/normalizer

- 1k trees equivalent.
- 1001 trees equivalent rejects with the accepted MVP limit diagnostic.
- 5k trees equivalent remains future hardening/stress, outside MVP.
- Wiele arkuszy i ukryte slowniki.
- Memory bounded parsing.

### DB preview

- Conflict check dla 1k positions wykorzystuje indeks `(orchard_id, plot_id, row_number, position_in_row)`/pokrewne indeksy.
- 5k conflict/confirm/read evidence wraca w future hardening.
- Variety lookup batched, nie per row.
- Plot lookup jednorazowy.

### Confirm

- Bulk insert chunk size dobrany eksperymentalnie.
- Confirm all-or-nothing dla max MVP size.
- Timeout behavior czytelny.
- Re-run after failure nie tworzy czesciowych danych.

### Read models after import

- `/trees` paginated list.
- Plot detail scale profile.
- Focused row detail.
- Variety locations report.
- Harvest location/list reports nie regresuja.

## Regression tests

- Existing `createTree` nadal blokuje duplicate active location.
- Existing `create_bulk_tree_batch` nadal tworzy zakres i zapisuje `planted_batch_id`.
- Existing bulk deactivate nadal oznacza `removed` + `is_active=false`.
- PVO nadal inferuje empty positions tylko wewnatrz min/max.
- Duplicate active location across `section_name` nadal jest traktowany jako duplicate, dopoki DB unique sie nie zmieni.
- `irregular` nadal blokuje row/range activity and harvest flows.
- Account export nadal obejmuje tylko owned orchards dla zwyklego usera.
- Baseline QA nadal przechodzi po `pnpm seed:baseline-reset` -> `pnpm qa:baseline-status`.

## Minimalny zestaw edge cases do pierwszego pakietu

- Jeden rzad i jedna odmiana.
- Wiele odmian w jednym rzedzie.
- Rozne gatunki w jednym rzedzie.
- Brakujace stanowisko.
- Martwe drzewo.
- Dosadzenie innej odmiany.
- Nieznana odmiana.
- Literowka w odmianie.
- Case-only i diacritics-only roznice nazw.
- Nakladajace sie zakresy.
- Luka pomiedzy zakresami.
- Wyjatek poza zakresem.
- Konflikt z istniejacym aktywnym drzewem.
- Existing inactive tree w tej samej lokalizacji.
- Ponowne przeslanie tego samego pliku.
- Ponowne zatwierdzenie importu.
- Brak uprawnien workera do resolution i confirm.
- Outsider bez membership.
- Zmiana membership po preview.
- Zmiana aktywnego orchard po preview.
- Import kilku tysiecy drzew jako future hardening.

## Fixture XLSX

Fixture XLSX mozna trzymac w repo, ale powinny byc male i deterministyczne. Dla testow parsera warto rownolegle trzymac canonical JSON expected output.

Rekomendowane fixture:

- `single-row-one-variety.xlsx`
- `multi-variety-row-with-missing.xlsx`
- `unknown-variety.xlsx`
- `overlapping-ranges.xlsx`
- `conflict-existing-tree.xlsx`
- `large-plot-1k.xlsx` albo generator testowy, jesli binary bylby zbyt duzy
- `large-plot-5k.xlsx` jako future hardening fixture poza MVP

Dla arkuszy z formulami/listami/ukrytymi slownikami:

- testowac wartosci wyjsciowe parsera, nie binary diff calego pliku;
- snapshotowac canonical JSON;
- trzymac generator template jako deterministyczna funkcje;
- walidowac, ze ukryte ID i listy zostaly wygenerowane dla aktualnego orchard.

# Tree inventory import - recommended import contract

## Status dokumentu

To jest aktywny maintenance reference dla wdrozonego `tree_inventory_v1` MVP.
Nie zastepuje kodu ani testow, ale porzadkuje kontrakt workbook/canonical JSON
i zasady, ktore trzeba zachowac przy refaktorach parsera, normalizera, preview,
variety resolution albo confirm.

Aktualny kod source of truth:

- `lib/tree-inventory-import/contracts.ts`
- `lib/tree-inventory-import/template-generator.server.ts`
- `lib/tree-inventory-import/parser.server.ts`
- `lib/tree-inventory-import/normalizer.ts`
- `lib/tree-inventory-import/preview.server.ts`
- `lib/tree-inventory-import/variety-resolution.server.ts`
- `lib/tree-inventory-import/confirm.server.ts`
- `supabase/migrations/037_create_tree_inventory_import_staging.sql`
- `supabase/migrations/038_create_tree_inventory_confirm_rpc.sql`
- `supabase/migrations/039_guard_tree_inventory_confirm_plot_status.sql`

Przy polach odmian nalezy uwzgledniac `variety` reference z `status`,
`raw_name`, `raw_variety_id` i `resolved_variety_id`; stare pola
`variety_id`/`variety_name` sa tylko wygodnym odbiciem dla obecnego modelu
`trees` i nie sa jedynym nosnikiem stanu resolution.

## Wspierany zakres MVP

MVP importu jest waski:

- jeden plik XLSX dotyczy jednego `active_orchard`;
- jeden plik dotyczy jednego `plot`;
- `plot.layout_type` musi byc `rows`; `mixed` dopuscic dopiero po dodatkowych zasadach;
- input pracownika opisuje ciagle segmenty rzedow;
- confirm materializuje pojedyncze rekordy `trees`;
- konflikty z aktywnymi drzewami blokuja confirm;
- pobranie szablonu, preview i nowy zapis przez confirm wymagaja
  niezarchiwizowanej dzialki.
  Preview sprawdza przynaleznosc dzialki i aktualne `layout_type=rows`.
  Confirm sprawdza archiwizacje wewnatrz transakcji, a przypisanie danych do
  sadu jest dodatkowo egzekwowane przez constraints i triggery;
- preview jest obowiazkowy;
- confirm ponownie uruchamia walidacje;
- confirm jest all-or-nothing;
- importer nie tworzy automatycznie nowych odmian bez jawnej decyzji w preview;
- missing positions nie sa zapisywane jako `trees`;
- brak rekordu w pliku nie zmienia istniejacego drzewa;
- limit rozmiaru pliku XLSX wynosi 5 MiB. Limit zadania Server Action
  uwzglednia dodatkowo narzut formularza multipart;
- MVP limituje jeden import do 1k expanded positions; wieksze kwatery nalezy
  dzielic na mniejsze importy;
- `exceljs@4.4.0` jest wybrana server-side dependency do XLSX.

## Arkusze XLSX i obecna rola MVP

| Arkusz | Obecna rola MVP | Cel | Dane juz obslugiwane przez DB | Dane wymagajace rozbudowy | Uwagi |
|---|---:|---|---|---|---|
| `INSTRUKCJA` | generated, read-only | Instrukcje dla pracownika, przyklady segmentow, znaczenie brakow i wyjatkow | Brak, arkusz informacyjny | Brak | Generowany i zablokowany, wymagana obecnosc |
| `METADANE` | generated, hidden | Kontekst pliku i kontraktu | `orchard_id`, `plot_id`, nazwy/kody jako lookup; staging zapisuje `file_hash`, `normalized_hash`, `import_id` i confirm metadata | Brak dla v1 MVP | Techniczne pola sa ukryte/zablokowane i zawsze rewalidowane server-side |
| `RZEDY` | future | Deklaracja spodziewanych zakresow pozycji per row | Plot-level defaults | Row entity, per-row length, direction, spacing, GPS | Aktualny generator pomija arkusz, parser go ignoruje |
| `OBECNE_NASADZENIA` | generated, visible reference | Widoczny kontekst istniejacych aktywnych drzew na wybranej dzialce | `trees`, `varieties`, `plots` | Editable update/snapshot mode | Tylko do podgladu; parser/import ignoruje arkusz |
| `WOLNE_ZAKRESY` | generated, visible reference | Widoczny kontekst potencjalnych wolnych miejsc | `plots.default_row_count`, `plots.default_trees_per_row`, `trees` | Per-row length entity, sekcje, update/snapshot mode | Tylko do podgladu; parser/import ignoruje arkusz |
| `NASADZENIA` | user input, parsed | Ciagle jednorodne segmenty | `trees` po materializacji, `varieties`, `plots`, staging source rows/positions | Przyblizony rok/range jako struktura finalnego tree modelu | Glowny arkusz create-only importu |
| `WYJATKI` | user input, parsed | Braki, pojedyncze odstepstwa, stan/variety override | Czesciowo przez brak rekordu, `condition_status`, `notes`, staging source rows/positions | Permanent station, explicit missing status | Wymagana obecnosc arkusza, uzupelniamy tylko wiersze z wyjatkami |
| `SLOWNIKI` | generated, hidden | Plot/variety/status/layout lists | Aktualna baza aktywnego orchard | Aliasy/canonical species jesli potrzebne | Generowany z bazy |

## Aktualny uklad wygenerowanego szablonu

Runtime template zachowuje techniczny kontrakt parsera, ale nie pokazuje go jako
glownego widoku dla pracownika:

- row 1 w `NASADZENIA` i `WYJATKI` zawiera techniczne nazwy kolumn wymagane
  przez parser i jest ukryty;
- rows 2-4 zawieraja tytul, krotka instrukcje i ludzkie etykiety kolumn;
- user wpisuje dane od row 5;
- widoczny arkusz `OBECNE_NASADZENIA` pokazuje istniejace aktywne drzewa dla
  wybranej dzialki jako kontekst read-only; nie nalezy go kopiowac wprost do
  `NASADZENIA`;
- widoczny arkusz `WOLNE_ZAKRESY` pokazuje potencjalne wolne zakresy pozycji,
  jesli dzialka ma uzupelnione `default_row_count` i
  `default_trees_per_row`;
- techniczne kolumny, m.in. `segment_key`, `exception_key`, `plot_code`,
  `variety_id`, `planted_at`, `planted_year`, `pollinator_info` i
  `location_verified`, sa ukryte w arkuszach wejsciowych;
- `plot_id`, `orchard_id`, `plot_code` i slowniki pozostaja w ukrytych
  arkuszach `METADANE`/`SLOWNIKI`;
- puste wiersze nie sa materializowane w XLSX; walidacje sa zapisane jako
  zakresy od row 5 do limitow MVP.

## `METADANE` - pola szablonu

| Kolumna | Wymagane | Edycja usera | Zrodlo | Mapowanie | Uwagi |
|---|---:|---|---|---|---|
| `xlsx_contract_version` | tak | locked | aplikacja | XLSX import contract | `tree_inventory_v1` |
| `canonical_contract_version` | tak | locked | aplikacja | canonical JSON contract | `tree_inventory_v1` |
| `generated_at` | tak | locked | aplikacja | audit/report | ISO timestamp |
| `generated_by_profile_id` | tak | hidden locked | aplikacja | audit | nie source of auth |
| `orchard_id` | tak | hidden locked | aplikacja | active orchard check | confirm porownuje z resolverem |
| `orchard_name` | tak | locked | baza | display only | dla czlowieka |
| `plot_id` | tak | hidden locked | baza | `trees.plot_id` | Podstawa odczytu dzialki, rewalidowana w active orchard |
| `plot_code` | generowane | locked | baza | display | Pole opisowe |
| `plot_name` | tak | locked | baza | display only | dla instrukcji |
| `plot_layout_type` | tak | locked | baza | validation | MVP: `rows` |
| `import_mode` | tak | locked | produkt | import behavior | MVP `incremental_create`; update/snapshot sa future docs |
| `allow_new_varieties` | tak | locked | produkt | behavior | `false`; nowe odmiany wymagaja jawnego `create_new` w preview |
| `conflict_strategy` | tak | locked | produkt | behavior | MVP `reject` |

## `RZEDY` - przyszly arkusz

Kontrakt MVP korzysta z zakresow wpisanych w `NASADZENIA`. Proponowany arkusz
`RZEDY` moze kiedys opisac `row_key`, `section_name`, `row_number`,
`expected_from_position`, `expected_to_position` i `row_notes`. Deklaracja
osobnych granic i uwag do rzedow wymaga decyzji o walidacji.

## `NASADZENIA` - wartosci wiersza

Parser wymaga technicznych kolumn w wierszu naglowka. Tabela opisuje wymagania
dla wartosci w komorkach.

| Kolumna | Wymagane | Typ | Mapowanie | Uwagi |
|---|---:|---|---|---|
| `segment_key` | nie | text | import-only | Normalizer nadaje `S1`, `S2` itd., gdy komorka jest pusta |
| `plot_code` | generowane | text | display | Cel importu wyznacza `METADANE.plot_id` |
| `section_name` | nie | text | `trees.section_name` | Etykieta, nie unique axis |
| `row_number` | tak | integer | `trees.row_number` | Positive int |
| `from_position` | tak | integer | expand to `trees.position_in_row` | Positive int |
| `to_position` | tak | integer | expand to `trees.position_in_row` | `to >= from` |
| `species` | tak | list/text | `trees.species`, `varieties.species` check | Preferowac slownik |
| `variety_id` | nie | hidden | `trees.variety_id` | Dla `known` preview weryfikuje ID lub dopasowuje nazwe i gatunek wewnatrz active orchard |
| `variety_name` | tak dla `known` i `new_candidate` | list/text | display + validation | Preview sprawdza aktualny katalog odmian |
| `variety_confidence` | tak | enum | import behavior | `known`, `unknown`, `uncertain`, `new_candidate` |
| `condition_status` | tak | enum | `trees.condition_status` | `new`, `good`, `warning`, `critical`, `removed`. Confirm zapisuje nowe drzewo w stanie `removed` jako nieaktywne |
| `planted_at` | nie | date | `trees.planted_at` | Tylko dokladna data |
| `planted_year` | nie | integer | notes/import-only | Nie ma natywnego field |
| `planted_year_from` | nie | integer | notes/import-only | Dla "okolo 2015-2017" |
| `planted_year_to` | nie | integer | notes/import-only | Dla zakresu |
| `rootstock` | nie | text/list | `trees.rootstock` | Free text |
| `pollinator_info` | nie | text | `trees.pollinator_info` | Free text |
| `location_verified` | nie | boolean | `trees.location_verified` | Default `false` |
| `notes` | nie | text | `trees.notes` | Tu mozna recznie wpisac przypuszczenie o odmianie do pozniejszej weryfikacji |

## `WYJATKI` - wartosci wiersza

Kazdy wyjatek obejmuje jedna pozycje. Normalizer wyszukuje cel po numerze
rzedu i pozycji w dzialce i blokuje dwa wyjatki na tej samej pozycji.

| Kolumna | Wymagane | Typ | Mapowanie | Uwagi |
|---|---:|---|---|---|
| `exception_key` | nie | text | import-only | Normalizer nadaje `E1`, `E2` itd., gdy komorka jest pusta |
| `segment_key` | nie | text | import-only | Referencja techniczna, lokalizacja wyznacza cel wyjatku |
| `plot_code` | generowane | text | display | Cel importu wyznacza `METADANE.plot_id` |
| `section_name` | nie | text | `trees.section_name` | Etykieta, pozycja w segmencie zachowuje jego sekcje |
| `row_number` | tak | integer | location | Positive int |
| `position_in_row` | tak | integer | location | MVP single position |
| `exception_type` | tak | enum | behavior | Patrz slownik ponizej |
| `species` | warunkowo | text/list | `trees.species` | Potrzebne dla `replacement` poza segmentem i przy zmianie gatunku |
| `variety_id` | warunkowo | hidden | `trees.variety_id` | Jak w nasadzeniach |
| `variety_name` | warunkowo | list/display | display | Jak w nasadzeniach |
| `variety_confidence` | tak | enum | import behavior | Normalizer waliduje pewnosc takze w wierszu wyjatku |
| `condition_status` | warunkowo | enum | `trees.condition_status` | Dla condition override |
| `planted_at` | nie | date | `trees.planted_at` | Dla replacement |
| `planted_year`, `planted_year_from`, `planted_year_to` | nie | integer | notes/import-only | Przyblizony rok lub zakres |
| `rootstock` | nie | text | `trees.rootstock` | Dla replacement |
| `pollinator_info` | nie | text | `trees.pollinator_info` | Pole techniczne |
| `location_verified` | nie | boolean | `trees.location_verified` | Pole techniczne |
| `notes` | nie | text | `trees.notes` albo final report | Opis decyzji |

Wspierane wartosci `exception_type` obejmuja ponizsze przypadki.

- `missing_tree` - w segmencie nie ma drzewa; MVP nie tworzy rekordu `tree`.
- `different_variety` - jedna pozycja ma inna variety/species niz segment.
- `condition_override` - jedna pozycja ma inny stan niz segment.
- `dead_tree` - tworzy drzewo w stanie `critical`.
- `replacement` - opisuje inne drzewo na danej pozycji i moze wystapic
  poza segmentem. Konflikt z aktywnym drzewem blokuje import.
- `notes_only` - tylko informacja terenowa.

`different_variety` z `variety_confidence=unknown` i pustymi `variety_name`
oraz `variety_id` ustawia `variety.status=unknown` dla jednej pozycji.
Podglad akceptuje ja automatycznie i confirm zapisuje drzewo z
`variety_id=null`. `known` z pustymi danymi odmiany oraz pozostale wyjatki
bez danych nowej odmiany dziedzicza odmiane segmentu, jezeli na pozycji
powstaje drzewo. `uncertain` z podana nazwa tworzy w podgladzie kandydata
wymagajacego decyzji `owner` lub `super_admin`, takze przy znalezionym
dopasowaniu do istniejacej odmiany.

## `SLOWNIKI` - dane szablonu

Generator tworzy arkusz z aktualnej bazy i ustawien aplikacji.

- Wybrana dzialka: `plot_id`, `plot_code`, `plot_name`, `plot_layout_type`, `plot_status`.
- `varieties`: `variety_id`, `species`, `name`.
- `species_presets`: `apple`, `pear`, `plum`, `cherry`, plus orchard-local species z odmian.
- `condition_statuses`: `new`, `good`, `warning`, `critical`, `removed`.
- `variety_confidences`: `known`, `unknown`, `uncertain`, `new_candidate`.
- `exception_types`: jak wyzej.
- `boolean`: `true`, `false`.

Ukryte identyfikatory sluza do odczytu kontekstu. Preview i confirm weryfikuja
biezacy stan bazy.

## Kanoniczny JSON po normalizacji

Przyklad przedstawia segment z dwiema pozycjami i wyjatkiem na drugiej
pozycji. Pominieto opcjonalne pola kontekstu i dodatkowe dane zrodlowe.

```json
{
  "xlsx_contract_version": "tree_inventory_v1",
  "canonical_contract_version": "tree_inventory_v1",
  "import_id": null,
  "file_hash": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "generated_context": {
    "orchard_id": "90000000-0000-4000-8000-000000000001",
    "plot_id": "92000000-0000-4000-8000-000000000002",
    "plot_code": "SAD-01",
    "plot_layout_type": "rows"
  },
  "requested_behavior": {
    "import_mode": "incremental_create",
    "conflict_strategy": "reject",
    "allow_new_varieties": false
  },
  "segments": [
    {
      "source": {
        "sheet": "NASADZENIA",
        "row_number": 12,
        "row_key": "S1"
      },
      "segment_key": "S1",
      "location": {
        "plot_id": "92000000-0000-4000-8000-000000000002",
        "section_name": null,
        "row_number": 3,
        "from_position": 1,
        "to_position": 2
      },
      "tree_defaults": {
        "species": "Apple",
        "variety_id": "93000000-0000-4000-8000-000000000003",
        "variety_name": "Szampion",
        "variety": {
          "status": "known",
          "raw_name": "Szampion",
          "raw_variety_id": "93000000-0000-4000-8000-000000000003",
          "resolved_variety_id": "93000000-0000-4000-8000-000000000003"
        },
        "condition_status": "good",
        "planted_at": null,
        "rootstock": null,
        "pollinator_info": null,
        "location_verified": false,
        "notes": null
      },
      "import_only": {
        "variety_confidence": "known",
        "planted_year": null,
        "planted_year_from": 2015,
        "planted_year_to": 2017,
        "raw_values": {}
      }
    }
  ],
  "exceptions": [
    {
      "source": {
        "sheet": "WYJATKI",
        "row_number": 5,
        "row_key": "E1"
      },
      "exception_key": "E1",
      "segment_key": "S1",
      "location": {
        "plot_id": "92000000-0000-4000-8000-000000000002",
        "section_name": null,
        "row_number": 3,
        "position_in_row": 2
      },
      "exception_type": "missing_tree",
      "override": {
        "raw_values": {
          "exception_type": "missing_tree"
        }
      }
    }
  ],
  "expanded_positions": [
    {
      "source": {
        "sheet": "NASADZENIA",
        "row_number": 12,
        "row_key": "S1"
      },
      "segment_key": "S1",
      "exception_key": null,
      "location": {
        "plot_id": "92000000-0000-4000-8000-000000000002",
        "section_name": null,
        "row_number": 3,
        "position_in_row": 1
      },
      "planned_action": "create_tree",
      "tree": {
        "species": "Apple",
        "variety_id": "93000000-0000-4000-8000-000000000003",
        "variety_name": "Szampion",
        "variety": {
          "status": "known",
          "raw_name": "Szampion",
          "raw_variety_id": "93000000-0000-4000-8000-000000000003",
          "resolved_variety_id": "93000000-0000-4000-8000-000000000003"
        },
        "condition_status": "good",
        "planted_at": null,
        "rootstock": null,
        "pollinator_info": null,
        "location_verified": false,
        "notes": null
      },
      "import_only": {
        "variety_confidence": "known",
        "planted_year": null,
        "planted_year_from": 2015,
        "planted_year_to": 2017,
        "raw_values": {}
      }
    },
    {
      "source": {
        "sheet": "WYJATKI",
        "row_number": 5,
        "row_key": "E1"
      },
      "segment_key": "S1",
      "exception_key": "E1",
      "location": {
        "plot_id": "92000000-0000-4000-8000-000000000002",
        "section_name": null,
        "row_number": 3,
        "position_in_row": 2
      },
      "planned_action": "skip_missing",
      "tree": null,
      "import_only": {
        "variety_confidence": "known",
        "planted_year": null,
        "planted_year_from": 2015,
        "planted_year_to": 2017,
        "raw_values": {
          "exception_type": "missing_tree"
        }
      }
    }
  ],
  "diagnostics": []
}
```

`import_id` jest `null` w canonical JSON tworzonym przez normalizer. Wlasciwy
`inventory_imports.id`, `confirm_token_hash` i poczatkowy `confirm_version`
powstaja dopiero przy staging preview. Parser zapisuje SHA-256 bajtow XLSX
w postaci `sha256:<hex>`. Dla uploadu staging liczy drugi SHA-256 z tego
tekstu i przechowuje 64-znakowy wynik w `inventory_imports.file_hash`.
Canonical `planned_action=skip_missing` jest mapowane w preview do stagingowego
`inventory_import_positions.planned_action=missing_tree`.

## Mapowanie na obecne tabele

| JSON field | Obecna tabela/kolumna | Uwagi |
|---|---|---|
| `generated_context.orchard_id` | `orchards.id` | Sprawdzane z active orchard, nie przesylane do insert jako zaufane |
| `location.plot_id` | `trees.plot_id` | Musi nalezec do active orchard |
| `tree_defaults.species` | `trees.species` | Required |
| `tree_defaults.variety_id` | `trees.variety_id` | Optional; same orchard |
| `location.section_name` | `trees.section_name` | Optional text |
| `location.row_number` | `trees.row_number` | Required dla `rows` |
| expanded position | `trees.position_in_row` | Jeden rekord per position |
| `condition_status` | `trees.condition_status` | `removed` wymaga `is_active=false` |
| `planted_at` | `trees.planted_at` | Dokladna data |
| `rootstock` | `trees.rootstock` | Text |
| `pollinator_info` | `trees.pollinator_info` | Text |
| `location_verified` | `trees.location_verified` | Boolean |
| `notes` | `trees.notes` | Miejsce na import-only explanation w MVP |
| `import_id` | `inventory_imports.id` | Nadawane przy staging preview; canonical payload ma `import_id=null` przed zapisem |
| `source.row_number` | `inventory_import_source_rows.source_row_number` | Row provenance dla segmentow i wyjatkow |
| `file_hash` | `inventory_imports.file_hash` | Hash pliku ze zrodla. Dla uploadu przechowywany hash tekstu `sha256:<hex>`. Staging pomija oryginalne bajty XLSX |
| `normalized_hash` | `inventory_imports.normalized_hash` | Upload przekazuje ten sam hash zrodla. Wywolanie preview bez jawnej wartosci haszuje stabilnie serializowany canonical JSON |
| `confirm_token` | `inventory_imports.confirm_token_hash` | W DB przechowywany tylko hash tokenu |
| `confirm_version` | `inventory_imports.confirm_version` | Inkrementowany po zmianach resolution, blokuje stale confirm |
| `created_tree_mapping` | `inventory_import_created_trees` | Audit mapping staged position -> final `trees.id` |
| `planted_year_from/to` | brak | Notes albo migracja |
| `missing_tree` | brak | Import-only albo future station model |

## Dane, ktorych obecny model nie przechowuje strukturalnie

- Puste stanowisko jako osobny byt.
- Formalna dzialka ewidencyjna.
- Rzad jako encja z wlasnymi metadanymi.
- Per-row direction, spacing, training system, GPS endpoints.
- Variety aliases i canonical names.
- Przyblizony rok/przedzial posadzenia jako finalne pola `trees`.
- Raw unknown variety poza staging/report oraz `notes`.
- Oryginalne bytes XLSX.
- Bezpieczne undo po pozniejszych manual edits.

## Walidacja - rekomendowany podzial warstw

### Parser XLSX

Odpowiedzialnosc:

- odczyt arkuszy i komorek;
- wykrycie brakujacych arkuszy/kolumn;
- zachowanie source location: sheet, row, column, raw value;
- odrzucenie plikow z nieoczekiwanym contract version.

Nie powinien:

- laczyc z baza;
- zgadywac odmian;
- wykonywac insertow.

### Normalizator

Odpowiedzialnosc:

- trim tekstow;
- parse integer/date/boolean;
- ekspansja segmentow do pozycji logicznych;
- polaczenie `WYJATKI` z `NASADZENIA`;
- wykrycie overlap w pliku;
- wykrycie exception poza segmentem;
- wygenerowanie canonical JSON.

### Schema walidacyjne

Odpowiedzialnosc:

- wymagane pola;
- dodatnie liczby;
- `to_position >= from_position`;
- enumy;
- future date rules;
- limity rozmiaru importu.

### Warstwa domenowa

Odpowiedzialnosc:

- active orchard;
- plot layout support;
- variety ownership i species consistency;
- conflict strategy;
- missing/dead/replacement semantics;
- row/range rules.

### RPC / transakcja

Odpowiedzialnosc:

- final revalidation przy confirm;
- `can_manage_orchard` dla `owner` lub `super_admin`;
- conflict check against current DB;
- atomic insert dla v1 MVP; update/deactivate sa future-scope;
- final report rows.

### Constraints DB

Odpowiedzialnosc:

- FK orchard/plot/variety;
- check statusow;
- row/position pair;
- unique active location;
- RLS defense in depth.

## Preview i confirm

Runtime przechodzi przez ponizsze kroki.

```text
generate template
-> user fills XLSX
-> upload
-> parse
-> normalize
-> validate against current DB
-> preview report
-> user fixes and reuploads the file or resolves blocking candidates
-> ready preview
-> confirm revalidates
-> DB transaction
-> final report
```

Preview pokazuje liczbe pozycji po ekspansji, planowane rekordy drzew, braki,
konflikty z aktywnymi drzewami, kontekst nieaktywnych drzew, grupy odmian
i diagnostyke. Read model sprawdza wszystkie strony istniejacych drzew w
rzedach objetych importem. O statusie decyduja wszystkie diagnostyki, a
lista do 500 wynikow daje pierwszenstwo bledom.

Confirm wykonuje ponizsze operacje.

- wymagac aktualnej sesji;
- ponownie rozwiazac active orchard;
- ponownie sprawdzic `plot_id`;
- zablokowac zatwierdzenie, jesli dzialke zarchiwizowano od czasu preview;
- ponownie sprawdzic odmiany i konflikty;
- wykonac all-or-nothing transaction;
- zapisac finalny raport i zwrocic go do UI.

## Strategia konfliktow

MVP:

- `reject` jako jedyna strategia confirm.
- Konflikt to aktywne drzewo w `(plot_id,row_number,position_in_row)`.
- Konflikt blokuje caly import.
- Istniejace nieaktywne drzewo w tej samej lokalizacji jest kontekstem
  informacyjnym w preview i pozwala utworzyc nowy rekord.

Pozniejsze strategie:

- `skip_conflicts`;
- `update_existing`;
- `deactivate_and_create`;
- `fill_empty_fields_only`.

Kazda pozniejsza strategia wymaga osobnych testow, raportu i jasnej semantyki historii.

## Strategia idempotencji i staging

Obecny model staging:

- `import_id` generowany przy upload;
- w sciezce uploadu `file_hash` i `normalized_hash` zawieraja ten sam
  64-znakowy hash zrodla. Sa danymi audytowymi, a zmiana formatowania XLSX
  moze zmienic obie wartosci;
- `confirm_token` jest zwracany UI tylko po preview, a DB przechowuje
  `confirm_token_hash`;
- `confirm_version` invaliduje stale preview po zmianach variety resolution;
- unique guard istnieje dla `(orchard_id, idempotency_key)`, gdy idempotency key
  jest uzyty;
- final mapping jest zapisany w `inventory_import_created_trees`.

Ponowne confirm dla juz potwierdzonego `import_id` z poprawnym tokenem i
wersja zwraca utrwalony report. Ponowny upload tworzy osobny preview i
sprawdza aktualne konflikty DB. Hash nie sluzy do deduplikacji uploadow.

## Biblioteka XLSX

`exceljs@4.4.0` jest aktualna server-side dependency dla generowania i parsowania
workbookow. Kryteria, ktore nadal trzeba zachowac przy refaktorze:

- dziala w Node/server action albo route handler;
- nie trafia do client bundle;
- deterministic output dla testow;
- obsluga list rozwijanych i ukrytych arkuszy;
- kontrola memory dla duzych plikow;
- bezpieczne parsowanie wartosci i dat;
- aktywne utrzymanie i akceptowalna licencja.

## Minimalny kontrakt bledow

Kazdy blad/warning powinien miec:

```json
{
  "severity": "error",
  "code": "TREE_LOCATION_CONFLICT",
  "message": "Position is already occupied by an active tree.",
  "source": {
    "sheet": "NASADZENIA",
    "row_number": 12,
    "column": "from_position",
    "raw_value": "1"
  },
  "normalized_value": 1,
  "entity_refs": {
    "plot_id": "uuid",
    "row_number": 3,
    "position_in_row": 6
  }
}
```

Severity:

- `error` blocks confirm.
- `warning` can accompany a ready preview.
- `info` explains normalization or import-only data.

## Decyzje zamkniete dla `tree_inventory_v1` MVP

- MVP jest single-plot i wymaga aktywnego orchard rozwiazanego server-side.
- Plik jest create-only `incremental_create`.
- Worker moze pobrac template i zrobic upload/preview, ale nie moze rozstrzygac
  candidates ani confirmowac importu.
- Owner/`super_admin` moga uzyc `use_existing`, `create_new` albo
  `keep_unknown` w variety resolution.
- Staging DB jest czescia wdrozonego MVP.
- Oryginalne bytes XLSX nie sa przechowywane; zapisujemy hash, canonical payload,
  source rows, staged positions, candidate decisions i created-tree mapping.

Snapshot/update imports, deactivation modes, multi-plot XLSX i stabilne 5k
confirm pozostaja w osobnych future docs.

# Tree inventory update import contract draft

Status: draft for review before implementation.
Created: 2026-09-02.

## Recommended First Cut

Start with `tree_inventory_v2` as an update-only workbook for existing trees.
Keep `tree_inventory_v1` as the default create-only import.

First release scope:

- update existing active trees only;
- no tree deactivation/removal;
- no row/position moves;
- no create-new rows in the update workbook;
- no species/variety changes until update preview and variety resolution are
  designed together;
- blank editable cells mean "leave current value unchanged";
- stale protection uses `tree_id` plus `tree_updated_at`;
- confirm remains restricted to the same roles as current import confirm.

This gives users value quickly while keeping the risky cases separate.

## Workbook Shape

Visible sheets:

- `INSTRUKCJA`
- `AKTUALIZACJE`
- `OBECNE_NASADZENIA`
- `WOLNE_ZAKRESY`

Hidden/technical sheets:

- `METADANE`
- `SLOWNIKI`

`AKTUALIZACJE` should be the only editable update sheet in the first release.

## `AKTUALIZACJE` Columns

| Column | Visible | Editable | Required | Purpose |
|---|---:|---:|---:|---|
| `tree_id` | no | no | yes | Stable server key for the existing tree |
| `tree_updated_at` | no | no | yes | Stale-data guard |
| `action` | yes | yes | yes | `no_change` or `update_existing` |
| `section_name_current` | yes | no | no | Current context only |
| `row_number_current` | yes | no | yes | Current context only |
| `position_in_row_current` | yes | no | yes | Current context only |
| `species_current` | yes | no | yes | Current context only |
| `variety_name_current` | yes | no | no | Current context only |
| `condition_status_current` | yes | no | yes | Current context only |
| `condition_status_new` | yes | yes | no | New condition when action is `update_existing` |
| `rootstock_current` | yes | no | no | Current context only |
| `rootstock_new` | yes | yes | no | New rootstock when action is `update_existing` |
| `planted_at_current` | yes | no | no | Current context only |
| `planted_at_new` | yes | yes | no | New planted date when action is `update_existing` |
| `location_verified_current` | yes | no | yes | Current context only |
| `location_verified_new` | yes | yes | no | New location verification flag |
| `notes_current` | yes | no | no | Current context only |
| `notes_new` | yes | yes | no | Replacement notes when action is `update_existing` |
| `review_notes` | yes | yes | no | Import-only note for preview/final report |

Open follow-up:

- [ ] Decide whether `notes_new` replaces notes or appends to notes.
- [ ] Decide whether clearing nullable fields needs separate explicit columns
  such as `clear_rootstock` or `clear_notes`.
- [ ] Decide whether `species_new`/`variety_name_new` enter `tree_inventory_v2`
  or a later `tree_inventory_v2_1`.

## Metadata

Required metadata for update workbooks:

| Field | Value |
|---|---|
| `xlsx_contract_version` | `tree_inventory_v2` |
| `canonical_contract_version` | `tree_inventory_v2` |
| `import_mode` | `update_existing` |
| `conflict_strategy` | `reject` |
| `orchard_id` | active orchard at generation time |
| `plot_id` | selected plot at generation time |
| `generated_at` | server timestamp |
| `generated_by_profile_id` | current profile id |

## Action Semantics

- `no_change`: row is informational; preview counts it as no-op and confirm
  performs no write.
- `update_existing`: at least one `*_new` field must differ from the current DB
  value, otherwise preview counts it as no-op or warning depending on product
  decision.
- `deactivate_existing`: out of first release; add only with explicit product
  approval and audit tests.
- `create_new`: out of first release; use `tree_inventory_v1` create-only
  import for new plantings.

## Acceptance Scenarios

- [ ] No-op row with `action=no_change` uploads, previews as no-op and confirm
  writes nothing.
- [ ] Row with `action=update_existing` and `condition_status_new=warning`
  previews one update and confirm changes exactly that tree.
- [ ] Row with new `rootstock_new`, `planted_at_new` and
  `location_verified_new` updates only those fields.
- [ ] Blank `*_new` cells leave current DB values unchanged.
- [ ] Duplicate `tree_id` rows in one workbook block confirm.
- [ ] Unknown `tree_id` blocks confirm with source row diagnostics.
- [ ] Tree from another orchard or another plot blocks confirm.
- [ ] Stale `tree_updated_at` blocks confirm after the tree is edited in the
  app between download and upload.
- [ ] Inactive or removed existing tree blocks first-release update mode.
- [ ] Attempted row/position move is rejected or ignored according to final
  product decision; first recommendation is reject.
- [ ] Attempted species/variety update is rejected in first release.
- [ ] Existing `tree_inventory_v1` create-only import still passes full E2E.

## Canonical Draft

```json
{
  "xlsx_contract_version": "tree_inventory_v2",
  "canonical_contract_version": "tree_inventory_v2",
  "requested_behavior": {
    "import_mode": "update_existing",
    "conflict_strategy": "reject",
    "allow_new_varieties": false
  },
  "generated_context": {
    "orchard_id": "uuid",
    "plot_id": "uuid",
    "plot_layout_type": "rows",
    "orchard_name": "Sad Glowny",
    "plot_name": "Kwatera Polnocna",
    "plot_code": "MAIN-N"
  },
  "updates": [
    {
      "source": {
        "sheet": "AKTUALIZACJE",
        "row_number": 5,
        "row_key": "tree uuid"
      },
      "tree_id": "uuid",
      "tree_updated_at": "2026-09-02T10:30:00.000Z",
      "action": "update_existing",
      "current_location": {
        "plot_id": "uuid",
        "section_name": "A",
        "row_number": 1,
        "position_in_row": 12
      },
      "patch": {
        "condition_status": "warning",
        "rootstock": null,
        "planted_at": null,
        "location_verified": true,
        "notes": "Wymaga kontroli po gradobiciu"
      },
      "raw_values": {}
    }
  ],
  "diagnostics": []
}
```

## Implementation Notes

- Keep v1 parser behavior untouched and branch by contract version.
- Prefer a separate update-work table if `inventory_import_positions` becomes
  too overloaded.
- Confirm must re-read current trees and compare `tree_updated_at` inside the
  transaction.
- Audit should store before and after snapshots for every changed tree.
- Final report should include counts and enough row-level references to explain
  every no-op, update and blocked row.

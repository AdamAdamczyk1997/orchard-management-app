# Tree inventory template context reference plan

Status: complete; reference sheets accepted in manual download/open checks.
Created: 2026-09-02.

## Purpose

Make generated `tree_inventory_v1` templates easier to fill when the selected
plot already has active trees. The user should be able to open one workbook and
see enough current context to avoid accidental conflicts, without changing the
current `incremental_create` import behavior.

## Current Decision

Do not write existing trees into the importable `NASADZENIA` rows.

Reason:

- current confirm mode is `incremental_create`;
- rows in `NASADZENIA` are interpreted as new planned tree records;
- copying existing trees into import rows would create self-conflicts after
  upload and would be misleading for users.

Instead, add context as visible, read-only/reference worksheets that parser and
confirm ignore.

## Current Open Work To Close First

- [x] Improve generated template UX so `NASADZENIA` and `WYJATKI` have human
  labels and instructions.
- [x] Reduce generated template size by avoiding materialized empty rows.
- [x] Keep parser compatibility through hidden technical row 1 and user input
  from row 5.
- [x] Verify unit/integration/E2E import paths after the template layout change.
- [x] User manually downloads a fresh template and confirms the workbook is
  acceptable in spreadsheet software.
- [x] Commit the template UX/size change before starting reference-sheet work.

## Phase 1 - Existing Plantings Reference Sheet

Goal: add a visible non-import worksheet, tentatively `OBECNE_NASADZENIA`.

- [x] Add `OBECNE_NASADZENIA` to generated templates as a visible reference
  sheet.
- [x] Keep it outside `TREE_INVENTORY_REQUIRED_WORKSHEETS` so parser/confirm do
  not depend on it.
- [x] Load active trees for the selected plot in
  `GET /trees/import/template?plot_id=...`.
- [x] Group existing active trees into readable row/position ranges where
  adjacent positions share the same species, variety, condition and section.
- [x] Show at minimum: section, row, from position, to position, count, species,
  variety, condition and notes/context.
- [x] Add a clear sheet title explaining that this is reference only and should
  not be copied wholesale into `NASADZENIA`.
- [x] Keep technical IDs hidden or omit them unless a future update/snapshot mode
  requires them.
- [x] Add generator unit coverage for empty plot and plot with existing trees.
- [x] Add route/unit coverage that the sheet data source includes only active
  trees from the selected active orchard/plot.
- [x] Add an E2E/manual check by downloading a template for `Kwatera Polnocna`
  and confirming existing baseline plantings are visible.

## Phase 2 - Free Ranges Reference

Goal: help users see where they can safely add trees.

- [x] Decide whether free ranges should live in the same
  `OBECNE_NASADZENIA` sheet or a separate `WOLNE_ZAKRESY` sheet.
- [x] Use plot row defaults and/or PVO inferred positions to calculate likely
  empty positions.
- [x] Show row-level free ranges such as `row 1, positions 21-30`.
- [x] Mark calculation limitations clearly when a plot has no reliable row
  length/default position count.
- [x] Add tests for full row occupied, empty row, gaps inside a row and mixed
  section labels.
- [x] Confirm the generated sheet stays lightweight for larger row plots.

## Future Scope - Snapshot Or Update Import

This is intentionally separate from the completed reference-sheet work.
Detailed tracker remains active in
`../../01_implementation_materials/tree_inventory_import/future_snapshot_update_import_plan.md`.

- [x] Design a future mode where the workbook can represent existing trees as
  editable records.
- [x] Add stable `tree_id`/action columns only in that future mode.
- [x] Define actions such as `no_change`, `update_existing`,
  `deactivate_existing` and `create_new`.
- [x] Add stricter conflict, rollback and audit behavior before enabling this
  mode.

## Verification Gate

For Phase 1:

- [x] `pnpm typecheck`
- [x] `pnpm lint`
- [x] `pnpm exec vitest run tests/unit/tree-inventory-template-generator.spec.ts`
- [x] `pnpm exec vitest run tests/integration/tree-inventory-upload.spec.ts`
- [x] `pnpm test:e2e -- tests/e2e/tree-inventory-import.spec.ts`
- [x] manual download/open of template for a plot with existing trees

For Phase 2, add focused free-range unit tests before broad E2E.

For Phase 2:

- [x] `pnpm typecheck`
- [x] `pnpm lint`
- [x] `pnpm exec vitest run tests/unit/tree-inventory-template-generator.spec.ts tests/unit/tree-inventory-template-route.spec.ts tests/unit/tree-inventory-parser.spec.ts`
- [x] `pnpm test:e2e -- tests/e2e/tree-inventory-import.spec.ts`
- [x] manual download/open of template for a plot with existing trees and row
  defaults

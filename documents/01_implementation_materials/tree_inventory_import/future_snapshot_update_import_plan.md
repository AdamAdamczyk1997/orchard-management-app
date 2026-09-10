# Tree inventory snapshot/update import plan

Status: proposed next major feature; do not start schema or confirm changes
until this plan is reviewed.
Created: 2026-09-02.

## Purpose

Add a future import flow that can update existing trees from an Excel workbook
without weakening the already working `incremental_create` flow.

The current template reference sheets solve the immediate user problem: people
can see current plantings and likely free ranges before adding new trees. This
plan is for the larger next step where the workbook itself may represent
existing trees as editable records.

## Current State

- [x] `tree_inventory_v1` supports only `incremental_create`.
- [x] Runtime templates include reference-only `OBECNE_NASADZENIA` and
  `WOLNE_ZAKRESY` sheets.
- [x] Parser/import ignores reference sheets.
- [x] Staging already has `existing_tree_id`, but current preview uses it only
  for conflict/context.
- [x] DB `inventory_imports.import_mode` allows only `incremental_create`.
- [x] DB `inventory_import_positions.planned_action` allows only
  `create_tree`, `missing_tree`, `blocked_conflict` and `notes_only`.
- [x] `confirm_tree_inventory_import` only inserts new `trees`; it does not
  update or deactivate existing trees.

## Recommendation

Do not turn `OBECNE_NASADZENIA` into an editable import sheet.

Instead, introduce a separate future contract/mode, most likely
`tree_inventory_v2`, with an explicit editable worksheet such as
`AKTUALIZACJE`. That keeps the current safe create-only flow stable and avoids
ambiguous workbooks where users cannot tell whether a row creates, updates or
deactivates a tree.

## Product Decisions

- [x] Decide whether first update release is `update_existing` only, or whether
  it also includes `deactivate_existing`.
- [x] Decide whether `create_new` rows stay in `NASADZENIA` or whether the new
  mode uses one unified action sheet.
- [x] Decide whether a changed blank cell means "clear field" or "leave field
  unchanged".
- [x] Decide which fields are editable in the first update release:
  variety/species, condition, rootstock, planted date/year, notes,
  location_verified.
- [x] Decide whether row/position can be edited, or whether moving a tree is a
  separate later feature.
- [x] Decide whether managers can confirm update imports, or whether confirm
  remains owner/super_admin only.
- [x] Decide how much stale-data protection is required before confirm:
  `tree_id` only, or `tree_id` plus `tree_updated_at`.

## Phase 0 - Acceptance And Contract Design

- [x] Write example workbook scenarios before code:
  no-op row, simple condition update, variety update, notes update, stale row,
  missing tree, cross-plot tree, attempted location conflict.
- [x] Add one canonical fixture draft for update import in active docs.
- [x] Draft `tree_inventory_v2` worksheet columns and required metadata.
- [x] Keep `tree_inventory_v1` as default download/upload path in the current
  app; no `tree_inventory_v2` route, parser branch, template action or confirm
  path exists yet.
- [x] Define final report fields: updated count, no-op count, skipped count,
  blocked count, stale count and deactivated count if supported.

## Phase 1 - Template Generation

- [ ] Add a feature-gated update template path, not a silent change to the
  current download button.
- [ ] Add editable `AKTUALIZACJE` worksheet for existing trees.
- [ ] Include stable `tree_id` and `tree_updated_at` technical columns.
- [ ] Add an explicit `action` column with allowed values such as `no_change`,
  `update_existing` and maybe `deactivate_existing`.
- [ ] Pre-fill current values so a user can edit only intended fields.
- [ ] Keep current reference sheets visible for context.
- [ ] Add generator tests for hidden IDs, action dropdowns and stale timestamp
  columns.

## Phase 2 - Parser And Normalizer

- [ ] Add contract-version branching so v1 parsing remains unchanged.
- [ ] Parse `AKTUALIZACJE` rows separately from create-only `NASADZENIA`.
- [ ] Normalize each update row into a canonical work item with before/after
  intent.
- [ ] Treat blank editable cells according to the product decision from above.
- [ ] Detect duplicate `tree_id` rows in one workbook.
- [ ] Detect duplicate target row/position moves if location edits are allowed.
- [ ] Keep all validation diagnostics source-linked to sheet, row and column.

## Phase 3 - Staging Schema

- [ ] Add migration extending `inventory_imports.import_mode` beyond
  `incremental_create`.
- [ ] Add migration extending `inventory_import_positions.planned_action` or add
  a separate update work table if that keeps create and update paths cleaner.
- [ ] Add before/after JSON snapshots for updated trees.
- [ ] Add counters for updated/no-op/deactivated rows either as columns or in
  `summary_json`.
- [ ] Add indexes for `existing_tree_id` update lookups if current indexes are
  insufficient.
- [ ] Keep RLS/security definer behavior consistent with the current staging
  model.

## Phase 4 - Preview

- [ ] Load current trees by `tree_id` and active orchard/plot.
- [ ] Reject rows whose `tree_id` is not in the active orchard/plot.
- [ ] Reject stale rows when `tree_updated_at` differs from the current DB
  value, if stale protection is required.
- [ ] Compare current DB values to workbook values and classify rows as no-op,
  update, blocked or unsupported.
- [ ] Keep variety resolution support for changed varieties.
- [ ] Show preview summaries that are understandable before confirm.
- [ ] Add integration tests for stale rows, missing tree IDs, no-op rows and
  real updates.

## Phase 5 - Confirm

- [ ] Update `confirm_tree_inventory_import` or add a dedicated confirm RPC for
  update imports.
- [ ] Perform all writes atomically.
- [ ] Re-check active orchard, role, tree ownership, stale timestamps and
  location conflicts inside confirm, not only in preview.
- [ ] Write audit rows with before/after snapshots.
- [ ] Preserve idempotency behavior for already confirmed imports.
- [ ] Return final report with created/updated/no-op/deactivated counts.

## Phase 6 - UI And E2E

- [ ] Add a clear UI entry point for "update existing trees from Excel".
- [ ] Keep the current create-only import copy and flow unchanged.
- [ ] Show update-specific preview rows and blocked-row explanations.
- [ ] Add E2E for download update template -> edit existing tree -> upload ->
  preview -> confirm -> final report -> tree detail reflects change.
- [ ] Add E2E for stale workbook blocked after another edit.
- [ ] Add E2E proving `incremental_create` still works after v2 changes.

## Safety Rules

- [ ] No destructive/deactivation action without an explicit `action` value.
- [ ] No location moves in the first release unless we add dedicated conflict
  tests and clear UI copy.
- [ ] No hidden automatic update mode based on editing reference sheets.
- [ ] No confirm path that trusts workbook orchard/plot metadata without
  resolving active orchard again.
- [ ] No migration that breaks existing staged v1 imports.

## Verification Gate

- [ ] `pnpm typecheck`
- [ ] `pnpm lint`
- [ ] `pnpm test`
- [ ] `pnpm test:e2e -- tests/e2e/tree-inventory-import.spec.ts`
- [ ] new update-template generator tests
- [ ] new update parser/normalizer tests
- [ ] new update preview/confirm integration tests
- [ ] new update full-cycle E2E
- [ ] manual Excel/LibreOffice download-open-edit-upload smoke pass

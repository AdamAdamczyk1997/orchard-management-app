# Tree Inventory import

## Status

`tree_inventory_v1` MVP is complete and release-ready for the accepted scope:

- one active `orchard`;
- one target `plot` with `layout_type=rows`;
- `incremental_create`;
- `reject` conflict strategy;
- owner/`super_admin` variety resolution and confirm;
- up to 5 MiB per XLSX workbook;
- up to 1k expanded positions per import.

Workers can download templates, upload workbooks and review preview results, but
they cannot resolve variety candidates or confirm final writes.

Generated templates keep the technical `tree_inventory_v1` field contract in a
hidden row 1. User-facing `NASADZENIA` and `WYJATKI` sheets show short Polish
instructions and human column labels, with editable import rows starting at row
5. The visible `OBECNE_NASADZENIA` sheet shows current active plantings for the
selected plot as read-only context and is ignored by import parsing. The
visible `WOLNE_ZAKRESY` sheet uses plot row defaults plus active trees to show
potential free row/position ranges when the plot has enough layout metadata.
This keeps parser compatibility while avoiding large prefilled sheets.

## Active Maintenance Docs

Use these files for future maintenance, support and scoped follow-up work:

- [recommended_import_contract.md](./recommended_import_contract.md) - current
  `tree_inventory_v1` workbook/canonical contract notes.
- [test_scenarios.md](./test_scenarios.md) - scenarios worth preserving when
  refactoring parser, normalizer, preview, resolution or confirm.
- [phase_10_release_readiness.md](./phase_10_release_readiness.md) - user
  workflow, support/troubleshooting, rollback/recovery and manual QA checklist.
- [Instrukcja inwentaryzacji nasadzen](./Instrukcja_inwentaryzacji_nasadzen_po_review.docx)
  - saved Word snapshot of the user instructions.
- [workbook_instruction_review.md](./workbook_instruction_review.md) - comparison
  with the implemented workflow, the `different_variety` decision and wording
  for the next revision of the Word instructions.
- [future_snapshot_update_import_plan.md](./future_snapshot_update_import_plan.md) -
  proposed plan for a separate future Excel flow that can update existing trees
  without weakening the create-only `tree_inventory_v1` import.
- [future_update_import_contract_draft.md](./future_update_import_contract_draft.md) -
  draft `tree_inventory_v2` workbook shape, update-only column contract and
  acceptance scenarios.
- [mvp_import_support_notes.md](./mvp_import_support_notes.md) - support policy
  for the 1k MVP limit and split-import guidance.
- [future_5k_import_hardening_plan.md](./future_5k_import_hardening_plan.md) -
  future plan for stable 5k imports.

## Historical Context

The implementation roadmap, phase reports, initial audit/gap analysis and final
completion evidence are archived under
[documents/archive/tree_inventory_import](../../archive/tree_inventory_import).
The completed template reference-sheet tracker is archived there as
`22-template-context-reference-plan-completion.md`.
The completed full-cycle E2E acceptance tracker is archived there as
`23-full-cycle-e2e-acceptance-plan-completion.md`.

Treat those archived files as decision history, not as current source of truth.
When an archived file disagrees with current code, tests or the active docs in
this directory, use the current code/tests and this active directory first.

## Important Code Entry Points

- `app/(app)/trees/import/page.tsx`
- `app/(app)/trees/import/template/route.ts`
- `features/trees/tree-inventory-import-form.tsx`
- `server/actions/tree-inventory-import.ts`
- `lib/tree-inventory-import/`
- `supabase/migrations/037_create_tree_inventory_import_staging.sql`
- `supabase/migrations/038_create_tree_inventory_confirm_rpc.sql`
- `supabase/migrations/039_guard_tree_inventory_confirm_plot_status.sql`

## Important Tests

- `tests/unit/tree-inventory-import-contracts.spec.ts`
- `tests/unit/tree-inventory-template-generator.spec.ts`
- `tests/unit/tree-inventory-template-route.spec.ts`
- `tests/unit/tree-inventory-e2e-workbook-builder.spec.ts`
- `tests/unit/tree-inventory-parser.spec.ts`
- `tests/unit/tree-inventory-normalizer.spec.ts`
- `tests/integration/tree-inventory-preview.spec.ts`
- `tests/integration/tree-inventory-variety-resolution.spec.ts`
- `tests/integration/tree-inventory-confirm.spec.ts`
- `tests/security/tree-inventory-import-rls.spec.ts`
- `tests/e2e/tree-inventory-import-full-cycle.spec.ts`
- `tests/e2e/tree-inventory-import.spec.ts`
- `tests/e2e/tree-inventory-upload-limits.spec.ts`
- `tests/performance/tree-inventory-import-performance.spec.ts`

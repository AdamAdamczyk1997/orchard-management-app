# Phase 10 release readiness notes

## User workflow

1. User opens `/trees/import` in the active orchard.
2. User downloads a `tree_inventory_v1` template for one non-archived
   `rows` plot in the active orchard.
3. User fills `NASADZENIA` and adds rows to `WYJATKI` when needed. Both
   worksheets must remain in the workbook. `OBECNE_NASADZENIA` and
   `WOLNE_ZAKRESY` are read-only references from the time of download.
4. User uploads the XLSX workbook.
5. Server parses XLSX, normalizes canonical JSON and stages preview data.
6. Preview shows summary counts, diagnostics, active conflicts and variety
   candidate groups.
7. An `owner` or `super_admin` with active orchard context resolves blocking
   candidate groups.
8. An `owner` or `super_admin` with active orchard context confirms the
   staged import.
9. Confirm creates final `trees`, optional explicitly approved `varieties`,
   created-tree audit mappings and the final confirm report.

## First Import Into Empty Orchard

Supported MVP starting state:

- active orchard exists;
- target `plot` exists and has `layout_type=rows`;
- `trees=0`;
- `varieties=0`.

Expected behavior:

- `new_candidate` varieties are grouped in preview;
- owner can mark candidates as `create_new`;
- `unknown` groups are accepted automatically with no `trees.variety_id`.
  An `uncertain` group requires a decision and can be kept unknown;
- confirm creates explicitly approved varieties atomically with trees;
- missing positions still create no `trees` records.

## Variety Resolution

An `owner` or `super_admin` can resolve candidates in the active orchard.

For `different_variety`, select `unknown` and leave the variety name and ID
empty to create that tree with `variety_id=null`. `known` with blank variety
fields inherits the segment variety. Other exceptions without new variety
details also inherit it when they create a tree. A named `uncertain` entry
requires a decision in preview, including when a catalog match is suggested.
Upload the workbook again to apply this rule to a preview created before the
change.

- `use_existing`: maps candidate positions to an orchard-local variety with the
  same species.
- `create_new`: stores the decision in staging and creates the variety only
  during confirm.
- `keep_unknown`: allows tree materialization with `variety_id=null`.

Guardrails:

- workers can upload and preview but cannot finalize resolution or confirm;
- stale or deleted resolved varieties block confirm;
- raw XLSX variety names never create final `varieties` silently;
- `confirm_version` changes after resolution so stale confirm attempts fail.

## Known MVP Limits

- One XLSX file targets exactly one active orchard and one plot.
- Only `plot.layout_type=rows` is supported.
- Import mode is `incremental_create`.
- Conflict strategy is `reject`.
- The maximum XLSX file size is 5 MiB. The Server Action limit is 6 MiB for
  the entire multipart request. A request over the transport limit can
  fail before file validation produces a preview message.
- A single import supports up to 1,000 expanded positions, including
  `missing_tree` positions and `replacement` entries outside a segment.
- Larger plots should be split into smaller imports.
- No full snapshot, `update_existing`, `deactivate_and_create`,
  multi-plot XLSX or permanent station model in MVP.
- Stable 5k imports are tracked in
  [future 5k import hardening](./future_5k_import_hardening_plan.md).

## Support And Troubleshooting

| Symptom | Likely cause | Support response |
|---|---|---|
| Workbook is rejected before preview | Invalid XLSX, missing worksheet/header or unsupported contract | Ask user to download a fresh template and copy values into it |
| Workbook is too large | XLSX exceeds 5 MiB or request exceeds the multipart limit | Remove oversized workbook content or split the workbook into separate imports |
| Plot cannot be selected for download | Plot is archived, uses a layout outside `rows` or belongs to another orchard | Verify the active orchard and select an eligible plot |
| Preview or confirm reports an archived plot | Plot was archived since the template was downloaded | Restore the intended plot or start with a template for an eligible plot |
| Import exceeds position limit | More than 1k expanded positions | Ask user to split the plot into smaller row/position ranges |
| Preview shows active conflicts | Active tree already exists at the same plot row/position | User must remove conflict from workbook or resolve existing tree data outside import |
| Confirm button is disabled | Blocking diagnostics or unresolved candidate groups | Owner resolves candidates or fixes workbook and uploads again |
| Worker sees preview with no confirm action | Confirm requires orchard management access | An `owner` or `super_admin` must confirm |
| Confirm says preview is stale | Candidate resolution, token/version or DB state changed | Refresh preview/resolution and confirm again |
| Candidate mapping fails | Target variety was deleted or belongs to another orchard/species | Reopen preview and map to a current orchard-local variety |

## Rollback And Recovery

Before production rollout:

- keep migrations reversible through normal database backup/restore process;
- deploy feature after full Phase 10 gate;
- keep import route documented as MVP-limited to 1k positions.

After a failed preview:

- no final `trees` are created;
- user can upload a corrected workbook.

After a failed confirm:

- confirm is all-or-nothing;
- failed attempts should not create partial final trees;
- user should refresh preview because DB conflicts, membership, candidates or
  tokens may have changed.

After an accidental confirmed import:

- use `inventory_import_created_trees` to identify created tree IDs;
- review the persisted `confirm_report`;
- perform manual corrective operations through existing tree workflows or an
  operator-reviewed SQL recovery using the audit mapping;
- do not rely on automatic rollback in MVP.

## QA Coverage

Run the current gate before release. The evidence below identifies the
automated coverage for import behavior.

| Scenario | Evidence |
|---|---|
| Owner full import | `tests/e2e/tree-inventory-import.spec.ts` |
| First import into empty orchard, PVO and variety locations | `tests/e2e/tree-inventory-import-full-cycle.spec.ts` |
| Owner resolves `new_candidate`, automatically accepted `unknown` | `tests/e2e/tree-inventory-import.spec.ts` |
| Worker preview-only path and outsider denied path | `tests/e2e/tree-inventory-import.spec.ts` |
| Revoked membership | `tests/security/tree-inventory-import-rls.spec.ts` |
| Active orchard switch and access handling | `tests/e2e/orchard-access.spec.ts` |
| Archived plot before preview or confirm, transaction rollback and retry after restore | `tests/integration/tree-inventory-confirm.spec.ts` |
| Invalid workbook | `tests/e2e/tree-inventory-import.spec.ts` |
| Workbook over 1 MiB accepted and workbook over 5 MiB rejected | `tests/e2e/tree-inventory-upload-limits.spec.ts` |
| Errors beyond the diagnostics display cap block confirm | `tests/integration/tree-inventory-preview.spec.ts` |
| 1k accepted-limit import | `tests/performance/tree-inventory-import-performance.spec.ts` |
| Above-limit positions rejected | `tests/unit/tree-inventory-normalizer.spec.ts` |

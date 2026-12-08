import ExcelJS from "exceljs";
import { expect, test } from "@playwright/test";
import {
  TREE_INVENTORY_IMPORT_LIMITS,
  TREE_INVENTORY_WORKBOOK_SIZE_ERROR,
} from "@/lib/tree-inventory-import/limits";
import {
  loginWithPassword,
  selectOptionContaining,
  waitForDashboard,
} from "./support/app";
import { BASELINE_VARIETIES, SEEDED_USERS, uniqueName } from "./support/fixtures";
import {
  createRowsPlot,
  downloadAndFillTreeInventoryTemplateRows,
  uploadTreeInventoryWorkbook,
} from "./support/tree-inventory-import";

test("upload accepts a valid workbook above 1 MiB and reports the 5 MiB file limit", async ({ page }) => {
  test.setTimeout(180_000);
  await loginWithPassword(
    page,
    SEEDED_USERS.owner.email,
    SEEDED_USERS.owner.password,
  );
  await waitForDashboard(page, SEEDED_USERS.owner.primaryOrchardName);
  const plotName = uniqueName("PW upload limits");
  await createRowsPlot(page, { plotName });
  await page.goto("/trees/import");
  await selectOptionContaining(
    page.getByTestId("tree-inventory-template-plot-select"),
    plotName,
  );

  const upload = await downloadAndFillTreeInventoryTemplateRows(page, [
    {
      segment_key: "S1",
      row_number: 1,
      from_position: 1,
      to_position: 1,
      species: BASELINE_VARIETIES.ligol.species,
      variety_id: BASELINE_VARIETIES.ligol.id,
      variety_name: BASELINE_VARIETIES.ligol.name,
      variety_confidence: "known",
      condition_status: "good",
    },
  ]);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(upload.buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  const referenceSheet = workbook.getWorksheet("OBECNE_NASADZENIA")!;
  // Distinct values keep Excel's shared strings from collapsing the test data.
  for (let row = 10; row < 180; row += 1) {
    referenceSheet.getCell(row, 1).value = `Row ${row}: ${"Reference note ".repeat(2000)}`;
  }
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer({ zip: { compression: "STORE" } }));
  expect(buffer.length).toBeGreaterThan(4 * 1024 * 1024);
  expect(buffer.length).toBeLessThanOrEqual(TREE_INVENTORY_IMPORT_LIMITS.max_workbook_bytes);

  await uploadTreeInventoryWorkbook(page, { ...upload, buffer });
  await expect(page.getByTestId("tree-inventory-confirm-button")).toBeEnabled({
    timeout: 60_000,
  });

  await uploadTreeInventoryWorkbook(page, {
    ...upload,
    buffer: Buffer.alloc(TREE_INVENTORY_IMPORT_LIMITS.max_workbook_bytes + 1),
  });
  await expect(
    page.getByText(TREE_INVENTORY_WORKBOOK_SIZE_ERROR, { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("tree-inventory-preview")).toHaveCount(0);

  await uploadTreeInventoryWorkbook(page, upload);
  await expect(page.getByTestId("tree-inventory-confirm-button")).toBeEnabled({
    timeout: 60_000,
  });
  await expect(page.getByText(TREE_INVENTORY_WORKBOOK_SIZE_ERROR)).toHaveCount(0);
});

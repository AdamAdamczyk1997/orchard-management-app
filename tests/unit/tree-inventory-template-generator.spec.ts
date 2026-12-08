import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  TREE_INVENTORY_EXCEPTION_FIELDS,
  TREE_INVENTORY_FIRST_INPUT_ROW,
  TREE_INVENTORY_HUMAN_HEADER_ROW,
  TREE_INVENTORY_REQUIRED_WORKSHEETS,
  TREE_INVENTORY_SEGMENT_FIELDS,
  TREE_INVENTORY_TECHNICAL_HEADER_ROW,
} from "@/lib/tree-inventory-import/contracts";
import {
  TREE_INVENTORY_EXISTING_PLANTINGS_WORKSHEET_NAME,
  TREE_INVENTORY_FREE_RANGES_WORKSHEET_NAME,
  buildTreeInventoryTemplateFileName,
  generateTreeInventoryTemplateBuffer,
  generateTreeInventoryTemplateWorkbook,
  type GenerateTreeInventoryTemplateInput,
  type TreeInventoryTemplateExistingTree,
} from "@/lib/tree-inventory-import/template-generator.server";

const ORCHARD_ID = "90000000-0000-4000-8000-000000000001";
const PLOT_ID = "92000000-0000-4000-8000-000000000002";

function buildInput(
  overrides: Partial<GenerateTreeInventoryTemplateInput> = {},
): GenerateTreeInventoryTemplateInput {
  return {
    orchard: overrides.orchard ?? {
      id: ORCHARD_ID,
      name: "MAIN Orchard",
    },
    plot: overrides.plot ?? {
      id: PLOT_ID,
      orchard_id: ORCHARD_ID,
      name: "Kwatera 1",
      code: "SAD-01",
      status: "active",
      layout_type: "rows",
      default_row_count: 2,
      default_trees_per_row: 5,
    },
    varieties: overrides.varieties ?? [
      {
        id: "93000000-0000-4000-8000-000000000001",
        orchard_id: ORCHARD_ID,
        species: "Apple",
        name: "Ligol",
      },
      {
        id: "93000000-0000-4000-8000-000000000002",
        orchard_id: ORCHARD_ID,
        species: "Apple",
        name: "Szampion",
      },
      {
        id: "93000000-0000-4000-8000-000000000003",
        orchard_id: ORCHARD_ID,
        species: "Pear",
        name: "Konferencja",
      },
    ],
    existing_trees: overrides.existing_trees ?? [],
    generated_at: overrides.generated_at ?? "2026-08-08T18:00:00.000Z",
    generated_by_profile_id:
      overrides.generated_by_profile_id ??
      "95000000-0000-4000-8000-000000000005",
  };
}

function buildExistingTree(
  overrides: Partial<TreeInventoryTemplateExistingTree> = {},
): TreeInventoryTemplateExistingTree {
  return {
    id: overrides.id ?? "tree-1",
    orchard_id: overrides.orchard_id ?? ORCHARD_ID,
    plot_id: overrides.plot_id ?? PLOT_ID,
    species: overrides.species ?? "Apple",
    variety_id: Object.hasOwn(overrides, "variety_id")
      ? overrides.variety_id
      : "93000000-0000-4000-8000-000000000001",
    variety_name: Object.hasOwn(overrides, "variety_name")
      ? overrides.variety_name
      : "Ligol",
    section_name: overrides.section_name ?? "A",
    row_number: Object.hasOwn(overrides, "row_number")
      ? overrides.row_number
      : 1,
    position_in_row: Object.hasOwn(overrides, "position_in_row")
      ? overrides.position_in_row
      : 1,
    planted_at: overrides.planted_at ?? "2022-04-01",
    rootstock: overrides.rootstock ?? "M26",
    condition_status: overrides.condition_status ?? "good",
    notes: overrides.notes ?? null,
    location_verified: overrides.location_verified ?? true,
    is_active: overrides.is_active ?? true,
  };
}

async function loadWorkbook(
  buffer: Awaited<ReturnType<typeof generateTreeInventoryTemplateBuffer>>,
) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );

  return workbook;
}

function headersFor(worksheet: ExcelJS.Worksheet | undefined) {
  if (!worksheet) {
    return undefined;
  }

  const values = worksheet.getRow(1).values;

  return Array.isArray(values) ? values.slice(1) : Object.values(values);
}

describe("tree inventory template generator", () => {
  it("generates a v1 workbook with required worksheets and metadata", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(buildInput()),
    );

    expect(workbook.worksheets.map((worksheet) => worksheet.name)).toEqual([
      "INSTRUKCJA",
      TREE_INVENTORY_EXISTING_PLANTINGS_WORKSHEET_NAME,
      TREE_INVENTORY_FREE_RANGES_WORKSHEET_NAME,
      "METADANE",
      "NASADZENIA",
      "WYJATKI",
      "SLOWNIKI",
    ]);
    TREE_INVENTORY_REQUIRED_WORKSHEETS.forEach((worksheetName) => {
      expect(workbook.getWorksheet(worksheetName)).toBeDefined();
    });

    const metadata = workbook.getWorksheet("METADANE");
    const metadataRows = new Map<string, unknown>();
    metadata?.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        metadataRows.set(String(row.getCell(1).value), row.getCell(2).value);
      }
    });

    expect(metadata?.state).toBe("hidden");
    expect(metadataRows.get("xlsx_contract_version")).toBe("tree_inventory_v1");
    expect(metadataRows.get("canonical_contract_version")).toBe(
      "tree_inventory_v1",
    );
    expect(metadataRows.get("generated_at")).toBe("2026-08-08T18:00:00.000Z");
    expect(metadataRows.get("orchard_id")).toBe(ORCHARD_ID);
    expect(metadataRows.get("plot_id")).toBe(PLOT_ID);
    expect(metadataRows.get("plot_code")).toBe("SAD-01");
    expect(metadataRows.get("plot_layout_type")).toBe("rows");
    expect(metadataRows.get("import_mode")).toBe("incremental_create");
    expect(metadataRows.get("allow_new_varieties")).toBe(false);
    expect(metadataRows.get("conflict_strategy")).toBe("reject");
  });

  it("matches v1 segment and exception headers", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(buildInput()),
    );

    expect(headersFor(workbook.getWorksheet("NASADZENIA"))).toEqual([
      ...TREE_INVENTORY_SEGMENT_FIELDS,
    ]);
    expect(headersFor(workbook.getWorksheet("WYJATKI"))).toEqual([
      ...TREE_INVENTORY_EXCEPTION_FIELDS,
    ]);
  });

  it("keeps technical headers hidden behind human-facing input rows", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(buildInput()),
    );
    const segments = workbook.getWorksheet("NASADZENIA");
    const exceptions = workbook.getWorksheet("WYJATKI");

    expect(segments?.getRow(TREE_INVENTORY_TECHNICAL_HEADER_ROW).hidden).toBe(
      true,
    );
    expect(exceptions?.getRow(TREE_INVENTORY_TECHNICAL_HEADER_ROW).hidden).toBe(
      true,
    );
    expect(segments?.getCell(TREE_INVENTORY_HUMAN_HEADER_ROW, 4).value).toBe(
      "Rzad *",
    );
    expect(segments?.getCell(TREE_INVENTORY_HUMAN_HEADER_ROW, 5).value).toBe(
      "Od pozycji *",
    );
    expect(exceptions?.getCell(TREE_INVENTORY_HUMAN_HEADER_ROW, 5).value).toBe(
      "Rzad *",
    );
    expect(
      exceptions?.getCell(
        TREE_INVENTORY_HUMAN_HEADER_ROW,
        TREE_INVENTORY_EXCEPTION_FIELDS.indexOf("variety_confidence") + 1,
      ).value,
    ).toBe("Pewnosc odmiany *");
    expect(segments?.rowCount).toBeLessThan(20);
    expect(exceptions?.rowCount).toBeLessThan(20);
  });

  it("generates orchard-local dictionaries and dropdown ranges", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(buildInput()),
    );
    const dictionaries = workbook.getWorksheet("SLOWNIKI");
    const segments = workbook.getWorksheet("NASADZENIA");
    const exceptions = workbook.getWorksheet("WYJATKI");

    expect(dictionaries?.state).toBe("veryHidden");
    expect(dictionaries?.getColumn(6).hidden).toBe(true);
    expect(dictionaries?.getColumn(9).hidden).toBe(true);
    expect(dictionaries?.getColumn(1).values).toEqual([
      undefined,
      "species",
      "apple",
      "pear",
      "plum",
      "cherry",
      "Apple",
      "Pear",
    ]);
    expect(dictionaries?.getColumn(8).values).toEqual([
      undefined,
      "variety_name",
      "Ligol",
      "Szampion",
      "Konferencja",
    ]);

    expect(segments?.getCell(`G${TREE_INVENTORY_FIRST_INPUT_ROW}`).dataValidation)
      .toMatchObject({
      type: "list",
      formulae: ["'SLOWNIKI'!$A$2:$A$7"],
    });
    expect(segments?.getCell(`I${TREE_INVENTORY_FIRST_INPUT_ROW}`).dataValidation)
      .toMatchObject({
      type: "list",
      formulae: ["'SLOWNIKI'!$H$2:$H$4"],
    });
    expect(segments?.getCell(`J${TREE_INVENTORY_FIRST_INPUT_ROW}`).dataValidation)
      .toMatchObject({
      type: "list",
      formulae: ["'SLOWNIKI'!$B$2:$B$5"],
    });
    expect(segments?.getCell(`K${TREE_INVENTORY_FIRST_INPUT_ROW}`).dataValidation)
      .toMatchObject({
      type: "list",
      formulae: ["'SLOWNIKI'!$C$2:$C$6"],
    });
    expect(exceptions?.getCell(`G${TREE_INVENTORY_FIRST_INPUT_ROW}`).dataValidation)
      .toMatchObject({
      type: "list",
      formulae: ["'SLOWNIKI'!$D$2:$D$7"],
    });
  });

  it("hides technical columns while keeping worker input sheets editable", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(buildInput()),
    );
    const segments = workbook.getWorksheet("NASADZENIA");
    const exceptions = workbook.getWorksheet("WYJATKI");

    expect(segments?.getColumn(1).hidden).toBe(true);
    expect(segments?.getColumn(2).hidden).toBe(true);
    expect(segments?.getColumn(8).hidden).toBe(true);
    expect(exceptions?.getColumn(1).hidden).toBe(true);
    expect(exceptions?.getColumn(3).hidden).toBe(true);
    expect(exceptions?.getColumn(9).hidden).toBe(true);
    expect(readSheetProtection(segments)).toBeUndefined();
    expect(readSheetProtection(exceptions)).toBeUndefined();
  });

  it("adds a visible protected reference sheet for existing plantings", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(buildInput()),
    );
    const reference = workbook.getWorksheet(
      TREE_INVENTORY_EXISTING_PLANTINGS_WORKSHEET_NAME,
    );

    expect(reference?.state).toBe("visible");
    expect(reference?.getCell("A1").value).toBe(
      "OBECNE_NASADZENIA - podglad obecnych drzew",
    );
    expect(reference?.getCell("A3").value).toContain(
      "Import ignoruje jego zawartosc",
    );
    expect(reference?.getCell("B4").value).toBe("Rzad");
    expect(reference?.getCell("A5").value).toBe(
      "Brak aktywnych drzew dla tej dzialki.",
    );
    expect(readSheetProtection(reference)).toBeDefined();
  });

  it("adds a visible protected reference sheet for free ranges", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(buildInput()),
    );
    const freeRanges = workbook.getWorksheet(
      TREE_INVENTORY_FREE_RANGES_WORKSHEET_NAME,
    );

    expect(freeRanges?.state).toBe("visible");
    expect(freeRanges?.getCell("A1").value).toBe(
      "WOLNE_ZAKRESY - potencjalne wolne miejsca",
    );
    expect(freeRanges?.getCell("A3").value).toContain(
      "Import ignoruje jego zawartosc",
    );
    expect(freeRanges?.getCell("A4").value).toBe("Rzad");
    expect(freeRanges?.getRow(5).values).toEqual([
      undefined,
      1,
      1,
      5,
      5,
      undefined,
      0,
      "Caly domyslny rzad jest pusty. Import nadal sprawdzi konflikty podczas uploadu.",
    ]);
    expect(freeRanges?.getRow(6).values).toEqual([
      undefined,
      2,
      1,
      5,
      5,
      undefined,
      0,
      "Caly domyslny rzad jest pusty. Import nadal sprawdzi konflikty podczas uploadu.",
    ]);
    expect(readSheetProtection(freeRanges)).toBeDefined();
  });

  it("groups active existing plantings into readable adjacent ranges", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(
        buildInput({
          existing_trees: [
            buildExistingTree({
              id: "tree-1",
              position_in_row: 1,
              notes: "Pierwszy blok",
              location_verified: true,
            }),
            buildExistingTree({
              id: "tree-2",
              position_in_row: 2,
              notes: "Pierwszy blok",
              location_verified: false,
            }),
            buildExistingTree({
              id: "tree-3",
              position_in_row: 3,
              variety_id: "93000000-0000-4000-8000-000000000002",
              variety_name: "Szampion",
            }),
            buildExistingTree({
              id: "tree-removed",
              position_in_row: 4,
              condition_status: "removed",
            }),
            buildExistingTree({
              id: "tree-inactive",
              position_in_row: 5,
              is_active: false,
            }),
            buildExistingTree({
              id: "tree-without-position",
              row_number: null,
              position_in_row: null,
              species: "Pear",
              variety_id: "93000000-0000-4000-8000-000000000003",
              variety_name: "Konferencja",
              notes: "Wymaga uzupelnienia lokalizacji",
            }),
          ],
        }),
      ),
    );
    const reference = workbook.getWorksheet(
      TREE_INVENTORY_EXISTING_PLANTINGS_WORKSHEET_NAME,
    );

    expect(reference?.getRow(5).values).toEqual([
      undefined,
      "A",
      1,
      1,
      2,
      2,
      "Apple",
      "Ligol",
      "Dobre (good)",
      "M26",
      "2022-04-01",
      "Mieszana",
      "Pierwszy blok",
    ]);
    expect(reference?.getRow(6).values).toEqual([
      undefined,
      "A",
      1,
      3,
      3,
      1,
      "Apple",
      "Szampion",
      "Dobre (good)",
      "M26",
      "2022-04-01",
      "Sprawdzona",
    ]);
    expect(reference?.getRow(7).values).toEqual([
      undefined,
      "A",
      undefined,
      undefined,
      undefined,
      1,
      "Pear",
      "Konferencja",
      "Dobre (good)",
      "M26",
      "2022-04-01",
      "Sprawdzona",
      "Brak numeru rzedu lub pozycji; Wymaga uzupelnienia lokalizacji",
    ]);
    expect(reference?.rowCount).toBe(7);
  });

  it("calculates free gaps while marking full rows and ignoring inactive trees", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(
        buildInput({
          plot: {
            id: PLOT_ID,
            orchard_id: ORCHARD_ID,
            name: "Kwatera 1",
            code: "SAD-01",
            status: "active",
            layout_type: "rows",
            default_row_count: 3,
            default_trees_per_row: 5,
          },
          existing_trees: [
            buildExistingTree({ id: "row-1-pos-1", row_number: 1, position_in_row: 1 }),
            buildExistingTree({ id: "row-1-pos-3", row_number: 1, position_in_row: 3 }),
            buildExistingTree({ id: "row-1-pos-5", row_number: 1, position_in_row: 5 }),
            buildExistingTree({
              id: "row-1-pos-2-inactive",
              row_number: 1,
              position_in_row: 2,
              is_active: false,
            }),
            buildExistingTree({
              id: "row-2-pos-1",
              row_number: 2,
              position_in_row: 1,
              section_name: "B",
            }),
            buildExistingTree({
              id: "row-2-pos-2",
              row_number: 2,
              position_in_row: 2,
              section_name: "C",
            }),
            buildExistingTree({ id: "row-2-pos-3", row_number: 2, position_in_row: 3 }),
            buildExistingTree({ id: "row-2-pos-4", row_number: 2, position_in_row: 4 }),
            buildExistingTree({ id: "row-2-pos-5", row_number: 2, position_in_row: 5 }),
            buildExistingTree({
              id: "row-2-pos-6",
              row_number: 2,
              position_in_row: 6,
            }),
            buildExistingTree({
              id: "row-4-pos-1",
              row_number: 4,
              position_in_row: 1,
            }),
          ],
        }),
      ),
    );
    const freeRanges = workbook.getWorksheet(
      TREE_INVENTORY_FREE_RANGES_WORKSHEET_NAME,
    );

    expect(freeRanges?.getRow(5).values).toEqual([
      undefined,
      1,
      2,
      2,
      1,
      "A",
      3,
      "Potencjalnie wolny zakres. Import nadal sprawdzi konflikty podczas uploadu.",
    ]);
    expect(freeRanges?.getRow(6).values).toEqual([
      undefined,
      1,
      4,
      4,
      1,
      "A",
      3,
      "Potencjalnie wolny zakres. Import nadal sprawdzi konflikty podczas uploadu.",
    ]);
    expect(freeRanges?.getRow(7).values).toEqual([
      undefined,
      2,
      undefined,
      undefined,
      0,
      "A, B, C",
      5,
      "Brak wolnych pozycji w domyslnym zakresie. Import nadal sprawdzi konflikty podczas uploadu. W tym rzedzie sa aktywne drzewa poza domyslnym zakresem 1-5: 6.",
    ]);
    expect(freeRanges?.getRow(8).values).toEqual([
      undefined,
      3,
      1,
      5,
      5,
      undefined,
      0,
      "Caly domyslny rzad jest pusty. Import nadal sprawdzi konflikty podczas uploadu.",
    ]);
    expect(freeRanges?.getRow(9).values).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      "Istnieja aktywne drzewa poza domyslna liczba rzedow: 4.",
    ]);
  });

  it("explains why free ranges cannot be calculated without plot defaults", async () => {
    const workbook = await loadWorkbook(
      await generateTreeInventoryTemplateBuffer(
        buildInput({
          plot: {
            id: PLOT_ID,
            orchard_id: ORCHARD_ID,
            name: "Kwatera bez defaultow",
            code: "NO-DEFAULTS",
            status: "active",
            layout_type: "rows",
            default_row_count: null,
            default_trees_per_row: null,
          },
        }),
      ),
    );
    const freeRanges = workbook.getWorksheet(
      TREE_INVENTORY_FREE_RANGES_WORKSHEET_NAME,
    );

    expect(freeRanges?.getCell("A5").value).toBe(
      "Nie mozna wyliczyc wolnych zakresow: uzupelnij w ustawieniach dzialki liczbe rzedow i liczbe drzew w rzedzie.",
    );
  });

  it("limits free range reference rows so large plots keep lightweight templates", async () => {
    const workbook = await generateTreeInventoryTemplateWorkbook(
      buildInput({
        plot: {
          id: PLOT_ID,
          orchard_id: ORCHARD_ID,
          name: "Duza kwatera",
          code: "BIG",
          status: "active",
          layout_type: "rows",
          default_row_count: 1_005,
          default_trees_per_row: 1,
        },
      }),
    );
    const freeRanges = workbook.getWorksheet(
      TREE_INVENTORY_FREE_RANGES_WORKSHEET_NAME,
    );

    expect(freeRanges?.rowCount).toBe(1_005);
    expect(freeRanges?.getCell("A1004").value).toBe(1_000);
    expect(freeRanges?.getCell("G1005").value).toBe(
      "Lista zostala ucieta po 1000 wierszach, aby szablon pozostal lekki.",
    );
  });

  it("rejects cross-orchard plot, variety or tree input before workbook generation", async () => {
    await expect(
      generateTreeInventoryTemplateWorkbook(
        buildInput({
          plot: {
            id: PLOT_ID,
            orchard_id: "other-orchard",
            name: "Foreign plot",
            layout_type: "rows",
          },
        }),
      ),
    ).rejects.toMatchObject({
      code: "PLOT_ORCHARD_MISMATCH",
    });

    await expect(
      generateTreeInventoryTemplateWorkbook(
        buildInput({
          varieties: [
            {
              id: "93000000-0000-4000-8000-000000000009",
              orchard_id: "other-orchard",
              species: "Apple",
              name: "Foreign",
            },
          ],
        }),
      ),
    ).rejects.toMatchObject({
      code: "VARIETY_ORCHARD_MISMATCH",
    });

    await expect(
      generateTreeInventoryTemplateWorkbook(
        buildInput({
          existing_trees: [
            buildExistingTree({
              orchard_id: "other-orchard",
            }),
          ],
        }),
      ),
    ).rejects.toMatchObject({
      code: "TREE_ORCHARD_MISMATCH",
    });

    await expect(
      generateTreeInventoryTemplateWorkbook(
        buildInput({
          existing_trees: [
            buildExistingTree({
              plot_id: "other-plot",
            }),
          ],
        }),
      ),
    ).rejects.toMatchObject({
      code: "TREE_PLOT_MISMATCH",
    });
  });

  it("rejects unsupported MVP plot layouts", async () => {
    await expect(
      generateTreeInventoryTemplateWorkbook(
        buildInput({
          plot: {
            id: PLOT_ID,
            orchard_id: ORCHARD_ID,
            name: "Irregular plot",
            layout_type: "irregular",
          },
        }),
      ),
    ).rejects.toMatchObject({
      code: "PLOT_LAYOUT_UNSUPPORTED",
    });
  });

  it("builds deterministic download file names", () => {
    expect(
      buildTreeInventoryTemplateFileName({
        plot_code: "SAD-01",
        plot_name: "Kwatera 1",
        generated_at: "2026-08-08T18:00:00.000Z",
      }),
    ).toBe("tree_inventory_v1_sad-01_2026-08-08.xlsx");
  });
});

function readSheetProtection(worksheet: ExcelJS.Worksheet | undefined) {
  return (
    worksheet as
      | (ExcelJS.Worksheet & { sheetProtection?: unknown })
      | undefined
  )?.sheetProtection;
}

import ExcelJS from "exceljs";
import { getTreeConditionLabel } from "@/lib/domain/labels";
import { SPECIES_PRESETS } from "@/lib/domain/species";
import {
  TREE_INVENTORY_CANONICAL_CONTRACT_VERSION,
  TREE_INVENTORY_CONFLICT_STRATEGIES,
  TREE_INVENTORY_EXCEPTION_FIELDS,
  TREE_INVENTORY_EXCEPTION_TYPES,
  TREE_INVENTORY_FIRST_INPUT_ROW,
  TREE_INVENTORY_HUMAN_HEADER_ROW,
  TREE_INVENTORY_HUMAN_HELP_ROW,
  TREE_INVENTORY_HUMAN_TITLE_ROW,
  TREE_INVENTORY_IMPORT_MODES,
  TREE_INVENTORY_METADATA_FIELDS,
  TREE_INVENTORY_MVP_SUPPORTED_PLOT_LAYOUT_TYPES,
  TREE_INVENTORY_REQUIRED_WORKSHEETS,
  TREE_INVENTORY_SEGMENT_FIELDS,
  TREE_INVENTORY_TECHNICAL_HEADER_ROW,
  TREE_INVENTORY_TREE_CONDITION_STATUSES,
  TREE_INVENTORY_VARIETY_CONFIDENCES,
  TREE_INVENTORY_XLSX_CONTRACT_VERSION,
  type TreeInventoryExceptionField,
  type TreeInventoryMetadataField,
  type TreeInventorySegmentField,
} from "@/lib/tree-inventory-import/contracts";
import { TREE_INVENTORY_IMPORT_LIMITS } from "@/lib/tree-inventory-import/limits";
import type {
  PlotLayoutType,
  PlotStatus,
  TreeConditionStatus,
} from "@/types/contracts";

export type TreeInventoryTemplateOrchard = {
  id: string;
  name: string;
};

export type TreeInventoryTemplatePlot = {
  id: string;
  orchard_id: string;
  name: string;
  code?: string | null;
  status?: PlotStatus;
  layout_type: PlotLayoutType;
  default_row_count?: number | null;
  default_trees_per_row?: number | null;
};

export type TreeInventoryTemplateVariety = {
  id: string;
  orchard_id?: string | null;
  species: string;
  name: string;
};

export type TreeInventoryTemplateExistingTree = {
  id: string;
  orchard_id: string;
  plot_id: string;
  species: string;
  variety_id?: string | null;
  variety_name?: string | null;
  section_name?: string | null;
  row_number?: number | null;
  position_in_row?: number | null;
  planted_at?: string | null;
  rootstock?: string | null;
  condition_status: TreeConditionStatus;
  notes?: string | null;
  location_verified?: boolean | null;
  is_active: boolean;
};

export type GenerateTreeInventoryTemplateInput = {
  orchard: TreeInventoryTemplateOrchard;
  plot: TreeInventoryTemplatePlot;
  varieties: TreeInventoryTemplateVariety[];
  existing_trees?: TreeInventoryTemplateExistingTree[];
  generated_at: string;
  generated_by_profile_id: string;
};

export const TREE_INVENTORY_TEMPLATE_FILE_EXTENSION = "xlsx" as const;
export const TREE_INVENTORY_TEMPLATE_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" as const;
export const TREE_INVENTORY_EXISTING_PLANTINGS_WORKSHEET_NAME =
  "OBECNE_NASADZENIA" as const;
export const TREE_INVENTORY_FREE_RANGES_WORKSHEET_NAME =
  "WOLNE_ZAKRESY" as const;

const TEMPLATE_PROTECTION_PASSWORD = "tree_inventory_v1";
const SEGMENT_TEMPLATE_ROWS =
  TREE_INVENTORY_IMPORT_LIMITS.max_segment_rows;
const EXCEPTION_TEMPLATE_ROWS =
  TREE_INVENTORY_IMPORT_LIMITS.max_exception_rows;
const INPUT_SHEET_TITLE_FILL = "D9EAD3";
const INPUT_SHEET_HELP_FILL = "EEF7E8";
const INPUT_SHEET_HEADER_FILL = "6AA84F";
const INPUT_SHEET_HEADER_FONT = "FFFFFF";
const INPUT_SHEET_BORDER_COLOR = "B7D7A8";

const instructionRows = [
  ["Sadownik+ - import inwentaryzacji nasadzen"],
  [
    "Ten plik dotyczy jednego active orchard i jednego plot. Nie zmieniaj ukrytych arkuszy ani kolumn technicznych.",
  ],
  [
    "W arkuszu NASADZENIA wpisuj ciagle segmenty rzedow. Braki pojedynczych stanowisk wpisuj w WYJATKI jako missing_tree.",
  ],
  [
    "Import mode MVP to incremental_create, a conflict strategy to reject. Plik nie usuwa istniejacych drzew.",
  ],
  [
    "Ukryte ID sa tylko pomoca techniczna. Backend i tak ponownie sprawdzi active orchard, plot, varieties i konflikty.",
  ],
] as const;

const segmentWidths = {
  segment_key: 12,
  plot_code: 12,
  section_name: 16,
  row_number: 12,
  from_position: 14,
  to_position: 14,
  species: 16,
  variety_id: 12,
  variety_name: 24,
  variety_confidence: 18,
  condition_status: 18,
  planted_at: 12,
  planted_year: 12,
  planted_year_from: 20,
  planted_year_to: 18,
  rootstock: 18,
  pollinator_info: 12,
  location_verified: 12,
  notes: 32,
} satisfies Record<TreeInventorySegmentField, number>;

const exceptionWidths = {
  exception_key: 12,
  segment_key: 12,
  plot_code: 12,
  section_name: 16,
  row_number: 12,
  position_in_row: 16,
  exception_type: 22,
  species: 16,
  variety_id: 12,
  variety_name: 24,
  variety_confidence: 18,
  condition_status: 18,
  planted_at: 12,
  planted_year: 12,
  planted_year_from: 20,
  planted_year_to: 18,
  rootstock: 18,
  pollinator_info: 12,
  location_verified: 12,
  notes: 32,
} satisfies Record<TreeInventoryExceptionField, number>;

const existingPlantingReferenceFields = [
  "section_name",
  "row_number",
  "from_position",
  "to_position",
  "trees_count",
  "species",
  "variety_name",
  "condition_status",
  "rootstock",
  "planted_at",
  "location_verified",
  "notes",
] as const;

type ExistingPlantingReferenceField =
  (typeof existingPlantingReferenceFields)[number];

type ExistingPlantingReferenceRow = {
  section_name: string | null;
  row_number: number | null;
  from_position: number | null;
  to_position: number | null;
  trees_count: number;
  species: string;
  variety_name: string | null;
  condition_status: string;
  rootstock: string | null;
  planted_at: string | null;
  location_verified: string | null;
  notes: string | null;
};

const existingPlantingReferenceWidths = {
  section_name: 18,
  row_number: 10,
  from_position: 14,
  to_position: 14,
  trees_count: 12,
  species: 18,
  variety_name: 24,
  condition_status: 20,
  rootstock: 18,
  planted_at: 16,
  location_verified: 18,
  notes: 44,
} satisfies Record<ExistingPlantingReferenceField, number>;

const existingPlantingReferenceLabels = {
  section_name: "Sekcja",
  row_number: "Rzad",
  from_position: "Od pozycji",
  to_position: "Do pozycji",
  trees_count: "Liczba drzew",
  species: "Gatunek",
  variety_name: "Odmiana",
  condition_status: "Stan",
  rootstock: "Podkladka",
  planted_at: "Data posadzenia",
  location_verified: "Lokalizacja",
  notes: "Uwagi / kontekst",
} satisfies Record<ExistingPlantingReferenceField, string>;

const freeRangeReferenceFields = [
  "row_number",
  "from_position",
  "to_position",
  "free_positions_count",
  "section_context",
  "occupied_positions_count",
  "notes",
] as const;

type FreeRangeReferenceField = (typeof freeRangeReferenceFields)[number];

type FreeRangeReferenceRow = {
  row_number: number | null;
  from_position: number | null;
  to_position: number | null;
  free_positions_count: number | null;
  section_context: string | null;
  occupied_positions_count: number | null;
  notes: string;
};

const freeRangeReferenceWidths = {
  row_number: 10,
  from_position: 14,
  to_position: 14,
  free_positions_count: 16,
  section_context: 24,
  occupied_positions_count: 18,
  notes: 58,
} satisfies Record<FreeRangeReferenceField, number>;

const freeRangeReferenceLabels = {
  row_number: "Rzad",
  from_position: "Od pozycji",
  to_position: "Do pozycji",
  free_positions_count: "Wolnych miejsc",
  section_context: "Kontekst sekcji",
  occupied_positions_count: "Zajetych pozycji",
  notes: "Uwagi",
} satisfies Record<FreeRangeReferenceField, string>;

const FREE_RANGE_REFERENCE_ROW_LIMIT = 1_000;

const segmentHumanLabels = {
  segment_key: "Segment",
  plot_code: "Dzialka",
  section_name: "Sekcja",
  row_number: "Rzad *",
  from_position: "Od pozycji *",
  to_position: "Do pozycji *",
  species: "Gatunek *",
  variety_id: "ID odmiany",
  variety_name: "Odmiana",
  variety_confidence: "Pewnosc odmiany *",
  condition_status: "Stan *",
  planted_at: "Data posadzenia",
  planted_year: "Rok posadzenia",
  planted_year_from: "Rok posadzenia od",
  planted_year_to: "Rok posadzenia do",
  rootstock: "Podkladka",
  pollinator_info: "Zapylacz",
  location_verified: "Lokalizacja sprawdzona",
  notes: "Uwagi",
} satisfies Record<TreeInventorySegmentField, string>;

const exceptionHumanLabels = {
  exception_key: "Wyjatek",
  segment_key: "Segment",
  plot_code: "Dzialka",
  section_name: "Sekcja",
  row_number: "Rzad *",
  position_in_row: "Pozycja *",
  exception_type: "Typ wyjatku *",
  species: "Gatunek, jesli inny",
  variety_id: "ID odmiany",
  variety_name: "Odmiana, jesli inna",
  variety_confidence: "Pewnosc odmiany *",
  condition_status: "Stan, jesli inny",
  planted_at: "Data posadzenia",
  planted_year: "Rok posadzenia",
  planted_year_from: "Rok posadzenia od",
  planted_year_to: "Rok posadzenia do",
  rootstock: "Podkladka",
  pollinator_info: "Zapylacz",
  location_verified: "Lokalizacja sprawdzona",
  notes: "Uwagi",
} satisfies Record<TreeInventoryExceptionField, string>;

const hiddenSegmentFields = new Set<TreeInventorySegmentField>([
  "segment_key",
  "plot_code",
  "variety_id",
  "planted_at",
  "planted_year",
  "pollinator_info",
  "location_verified",
]);
const hiddenExceptionFields = new Set<TreeInventoryExceptionField>([
  "exception_key",
  "segment_key",
  "plot_code",
  "variety_id",
  "planted_at",
  "planted_year",
  "pollinator_info",
  "location_verified",
]);
const lockedSegmentFields = new Set<TreeInventorySegmentField>(hiddenSegmentFields);
const lockedExceptionFields =
  new Set<TreeInventoryExceptionField>(hiddenExceptionFields);
const segmentColumnNumbers = buildColumnNumberMap(TREE_INVENTORY_SEGMENT_FIELDS);
const exceptionColumnNumbers = buildColumnNumberMap(
  TREE_INVENTORY_EXCEPTION_FIELDS,
);

export type TreeInventoryTemplateGenerationErrorCode =
  | "PLOT_ORCHARD_MISMATCH"
  | "TREE_ORCHARD_MISMATCH"
  | "TREE_PLOT_MISMATCH"
  | "VARIETY_ORCHARD_MISMATCH"
  | "PLOT_LAYOUT_UNSUPPORTED";

export class TreeInventoryTemplateGenerationError extends Error {
  constructor(
    public readonly code: TreeInventoryTemplateGenerationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "TreeInventoryTemplateGenerationError";
  }
}

type DictionaryRanges = {
  species: string;
  varieties: string;
  variety_confidences: string;
  condition_statuses: string;
  exception_types: string;
  plot_codes: string;
  booleans: string;
};

export async function generateTreeInventoryTemplateWorkbook(
  input: GenerateTreeInventoryTemplateInput,
) {
  assertTemplateInput(input);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "OrchardLog";
  workbook.created = new Date(input.generated_at);
  workbook.modified = new Date(input.generated_at);

  const worksheets = createWorksheets(workbook);
  buildInstructionSheet(worksheets.instruction);
  buildExistingPlantingsSheet(worksheets.existingPlantings, input);
  buildFreeRangesSheet(worksheets.freeRanges, input);
  buildMetadataSheet(worksheets.metadata, input);
  const dictionaryRanges = buildDictionarySheet(worksheets.dictionaries, input);
  buildSegmentsSheet(worksheets.segments, input, dictionaryRanges);
  buildExceptionsSheet(worksheets.exceptions, input, dictionaryRanges);

  await worksheets.metadata.protect(TEMPLATE_PROTECTION_PASSWORD, {
    selectLockedCells: false,
    selectUnlockedCells: false,
  });
  await worksheets.dictionaries.protect(TEMPLATE_PROTECTION_PASSWORD, {
    selectLockedCells: false,
    selectUnlockedCells: false,
  });
  await worksheets.instruction.protect(TEMPLATE_PROTECTION_PASSWORD, {
    selectLockedCells: true,
    selectUnlockedCells: true,
  });
  await worksheets.existingPlantings.protect(TEMPLATE_PROTECTION_PASSWORD, {
    selectLockedCells: true,
    selectUnlockedCells: false,
  });
  await worksheets.freeRanges.protect(TEMPLATE_PROTECTION_PASSWORD, {
    selectLockedCells: true,
    selectUnlockedCells: false,
  });

  return workbook;
}

export async function generateTreeInventoryTemplateBuffer(
  input: GenerateTreeInventoryTemplateInput,
) {
  const workbook = await generateTreeInventoryTemplateWorkbook(input);
  const buffer = await workbook.xlsx.writeBuffer();

  return Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
}

export function buildTreeInventoryTemplateFileName(input: {
  plot_code?: string | null;
  plot_name: string;
  generated_at: string;
}) {
  const datePart = input.generated_at.slice(0, 10);
  const plotPart = slugifyTemplateFileNamePart(
    input.plot_code || input.plot_name,
  );

  return `tree_inventory_v1_${plotPart}_${datePart}.${TREE_INVENTORY_TEMPLATE_FILE_EXTENSION}`;
}

function assertTemplateInput(input: GenerateTreeInventoryTemplateInput) {
  if (input.plot.orchard_id !== input.orchard.id) {
    throw new TreeInventoryTemplateGenerationError(
      "PLOT_ORCHARD_MISMATCH",
      "Template plot must belong to the active orchard context.",
    );
  }

  if (
    input.plot.layout_type !== TREE_INVENTORY_MVP_SUPPORTED_PLOT_LAYOUT_TYPES[0]
  ) {
    throw new TreeInventoryTemplateGenerationError(
      "PLOT_LAYOUT_UNSUPPORTED",
      "tree_inventory_v1 template generation supports rows layout only.",
    );
  }

  const foreignVariety = input.varieties.find(
    (variety) =>
      variety.orchard_id != null && variety.orchard_id !== input.orchard.id,
  );

  if (foreignVariety) {
    throw new TreeInventoryTemplateGenerationError(
      "VARIETY_ORCHARD_MISMATCH",
      "Template dictionaries must not include varieties from another orchard.",
    );
  }

  const existingTrees = input.existing_trees ?? [];
  const foreignTree = existingTrees.find(
    (tree) => tree.orchard_id !== input.orchard.id,
  );

  if (foreignTree) {
    throw new TreeInventoryTemplateGenerationError(
      "TREE_ORCHARD_MISMATCH",
      "Template existing-planting context must not include trees from another orchard.",
    );
  }

  const otherPlotTree = existingTrees.find((tree) => tree.plot_id !== input.plot.id);

  if (otherPlotTree) {
    throw new TreeInventoryTemplateGenerationError(
      "TREE_PLOT_MISMATCH",
      "Template existing-planting context must not include trees from another plot.",
    );
  }
}

function createWorksheets(workbook: ExcelJS.Workbook) {
  const instruction = workbook.addWorksheet("INSTRUKCJA");
  const existingPlantings = workbook.addWorksheet(
    TREE_INVENTORY_EXISTING_PLANTINGS_WORKSHEET_NAME,
  );
  const freeRanges = workbook.addWorksheet(
    TREE_INVENTORY_FREE_RANGES_WORKSHEET_NAME,
  );
  const metadata = workbook.addWorksheet("METADANE", { state: "hidden" });
  const segments = workbook.addWorksheet("NASADZENIA");
  const exceptions = workbook.addWorksheet("WYJATKI");
  const dictionaries = workbook.addWorksheet("SLOWNIKI", {
    state: "veryHidden",
  });

  const createdRequired = [
    instruction,
    metadata,
    segments,
    exceptions,
    dictionaries,
  ].map((worksheet) => worksheet.name);

  if (createdRequired.join("|") !== TREE_INVENTORY_REQUIRED_WORKSHEETS.join("|")) {
    throw new Error("Tree inventory template worksheet order drifted.");
  }

  return {
    instruction,
    existingPlantings,
    freeRanges,
    metadata,
    segments,
    exceptions,
    dictionaries,
  };
}

function buildInstructionSheet(worksheet: ExcelJS.Worksheet) {
  worksheet.columns = [
    { key: "step", width: 16 },
    { key: "what", width: 46 },
    { key: "example", width: 58 },
  ];

  worksheet.mergeCells("A1:C1");
  worksheet.getCell("A1").value = instructionRows[0][0];
  worksheet.getCell("A1").font = { bold: true, size: 15 };
  worksheet.getCell("A1").fill = solidFill(INPUT_SHEET_TITLE_FILL);

  worksheet.mergeCells("A3:C3");
  worksheet.getCell("A3").value =
    "Najwazniejsza zasada: jeden wiersz w NASADZENIA opisuje jeden ciagly fragment rzedu o tych samych cechach.";
  worksheet.getCell("A3").alignment = { wrapText: true, vertical: "top" };

  worksheet.addRow([]);
  worksheet.addRow(["Krok", "Co robisz", "Przyklad / uwaga"]);
  worksheet.addRow([
    "1",
    "Idz do poczatku rzedu zgodnie z numeracja dzialki.",
    "Numeracja rzedow i pozycji musi byc taka sama jak w aplikacji.",
  ]);
  worksheet.addRow([
    "2",
    "Znajdz ciag drzew o tym samym gatunku, odmianie i stanie.",
    "Np. pozycje 1-25 = jablon Szampion.",
  ]);
  worksheet.addRow([
    "3",
    "Wpisz poczatek i koniec tego ciagu w NASADZENIA.",
    "Nie wpisuj kazdego drzewa osobno.",
  ]);
  worksheet.addRow([
    "4",
    "Pojedynczy brak albo odstepstwo wpisz w WYJATKI.",
    "Pusta pozycja to missing_tree. Uzyj removed tylko dla usunietego drzewa, ktore chcesz zachowac w ewidencji.",
  ]);
  worksheet.addRow([
    "5",
    "W WYJATKI zawsze wpisz pewnosc odmiany.",
    "Przy braku drzewa lub dziedziczeniu odmiany wybierz known i zostaw nazwe odmiany pusta.",
  ]);
  worksheet.addRow([
    "6",
    "Przy different_variety wpisz pewnosc innej odmiany.",
    "Nie znasz nazwy? Wybierz unknown i zostaw pole puste. Masz przypuszczenie? Wpisz nazwe i wybierz uncertain.",
  ]);
  worksheet.addRow([
    "7",
    "Przy replacement poza segmentem podaj gatunek i dane odmiany.",
    "Jeden plik moze obejmowac do 1000 pozycji, wliczajac braki.",
  ]);
  worksheet.addRow([
    "8",
    "Zachowaj naglowki i ukryte dane. Wgraj plik i sprawdz podglad.",
    "Backend ponownie sprawdzi sad, dzialke, odmiany i konflikty.",
  ]);

  worksheet.getRow(5).font = { bold: true };
  worksheet.getRow(5).fill = solidFill(INPUT_SHEET_HEADER_FILL);
  worksheet.getRow(5).font = { bold: true, color: { argb: INPUT_SHEET_HEADER_FONT } };
  worksheet.eachRow((row) => {
    row.alignment = { wrapText: true, vertical: "top" };
  });
}

function buildExistingPlantingsSheet(
  worksheet: ExcelJS.Worksheet,
  input: GenerateTreeInventoryTemplateInput,
) {
  const lastColumnNumber = existingPlantingReferenceFields.length;
  worksheet.columns = existingPlantingReferenceFields.map((field) => ({
    key: field,
    width: existingPlantingReferenceWidths[field],
  }));

  worksheet.mergeCells(1, 1, 1, lastColumnNumber);
  worksheet.mergeCells(2, 1, 2, lastColumnNumber);
  worksheet.mergeCells(3, 1, 3, lastColumnNumber);

  const titleCell = worksheet.getCell(1, 1);
  titleCell.value = "OBECNE_NASADZENIA - podglad obecnych drzew";
  titleCell.font = { bold: true, size: 14 };
  titleCell.fill = solidFill(INPUT_SHEET_TITLE_FILL);
  titleCell.alignment = { wrapText: true, vertical: "middle" };

  const contextCell = worksheet.getCell(2, 1);
  contextCell.value = `Dzialka: ${input.plot.name} (${getTemplatePlotCode(input.plot)}). Dane ponizej pomagaja uniknac konfliktow przy dopisywaniu nowych nasadzen.`;
  contextCell.fill = solidFill(INPUT_SHEET_HELP_FILL);
  contextCell.alignment = { wrapText: true, vertical: "top" };

  const noticeCell = worksheet.getCell(3, 1);
  noticeCell.value =
    "Ten arkusz jest tylko do podgladu. Import ignoruje jego zawartosc; nowych drzew nie dopisuj tutaj, tylko w arkuszu NASADZENIA.";
  noticeCell.fill = solidFill(INPUT_SHEET_HELP_FILL);
  noticeCell.alignment = { wrapText: true, vertical: "top" };

  existingPlantingReferenceFields.forEach((field, index) => {
    const cell = worksheet.getCell(TREE_INVENTORY_HUMAN_HEADER_ROW, index + 1);
    cell.value = existingPlantingReferenceLabels[field];
    cell.font = { bold: true, color: { argb: INPUT_SHEET_HEADER_FONT } };
    cell.fill = solidFill(INPUT_SHEET_HEADER_FILL);
    cell.alignment = { wrapText: true, vertical: "middle" };
    cell.border = thinBorder();
  });

  const referenceRows = buildExistingPlantingReferenceRows(
    input.existing_trees ?? [],
  );

  if (referenceRows.length === 0) {
    worksheet.mergeCells(
      TREE_INVENTORY_FIRST_INPUT_ROW,
      1,
      TREE_INVENTORY_FIRST_INPUT_ROW,
      lastColumnNumber,
    );
    const emptyCell = worksheet.getCell(TREE_INVENTORY_FIRST_INPUT_ROW, 1);
    emptyCell.value =
      "Brak aktywnych drzew dla tej dzialki.";
    emptyCell.font = { italic: true };
    emptyCell.alignment = { wrapText: true, vertical: "middle" };
    emptyCell.border = thinBorder();
  } else {
    referenceRows.forEach((referenceRow) => {
      const row = worksheet.addRow(referenceRow);
      row.eachCell((cell) => {
        cell.alignment = { wrapText: true, vertical: "top" };
        cell.border = thinBorder();
      });
    });
  }

  worksheet.getRow(1).height = 24;
  worksheet.getRow(2).height = 34;
  worksheet.getRow(3).height = 34;
  worksheet.getRow(TREE_INVENTORY_HUMAN_HEADER_ROW).height = 34;
  worksheet.views = [
    { state: "frozen", ySplit: TREE_INVENTORY_HUMAN_HEADER_ROW },
  ];
  worksheet.autoFilter = {
    from: {
      row: TREE_INVENTORY_HUMAN_HEADER_ROW,
      column: 1,
    },
    to: {
      row: TREE_INVENTORY_HUMAN_HEADER_ROW,
      column: lastColumnNumber,
    },
  };
}

function buildFreeRangesSheet(
  worksheet: ExcelJS.Worksheet,
  input: GenerateTreeInventoryTemplateInput,
) {
  const lastColumnNumber = freeRangeReferenceFields.length;
  worksheet.columns = freeRangeReferenceFields.map((field) => ({
    key: field,
    width: freeRangeReferenceWidths[field],
  }));

  worksheet.mergeCells(1, 1, 1, lastColumnNumber);
  worksheet.mergeCells(2, 1, 2, lastColumnNumber);
  worksheet.mergeCells(3, 1, 3, lastColumnNumber);

  const titleCell = worksheet.getCell(1, 1);
  titleCell.value = "WOLNE_ZAKRESY - potencjalne wolne miejsca";
  titleCell.font = { bold: true, size: 14 };
  titleCell.fill = solidFill(INPUT_SHEET_TITLE_FILL);
  titleCell.alignment = { wrapText: true, vertical: "middle" };

  const contextCell = worksheet.getCell(2, 1);
  contextCell.value = `Dzialka: ${input.plot.name} (${getTemplatePlotCode(input.plot)}). Wyliczenie bazuje na domyslnej liczbie rzedow i drzew w rzedzie oraz obecnych aktywnych drzewach.`;
  contextCell.fill = solidFill(INPUT_SHEET_HELP_FILL);
  contextCell.alignment = { wrapText: true, vertical: "top" };

  const noticeCell = worksheet.getCell(3, 1);
  noticeCell.value =
    "To jest arkusz pomocniczy. Import ignoruje jego zawartosc i nadal sprawdza konflikty w bazie podczas uploadu.";
  noticeCell.fill = solidFill(INPUT_SHEET_HELP_FILL);
  noticeCell.alignment = { wrapText: true, vertical: "top" };

  freeRangeReferenceFields.forEach((field, index) => {
    const cell = worksheet.getCell(TREE_INVENTORY_HUMAN_HEADER_ROW, index + 1);
    cell.value = freeRangeReferenceLabels[field];
    cell.font = { bold: true, color: { argb: INPUT_SHEET_HEADER_FONT } };
    cell.fill = solidFill(INPUT_SHEET_HEADER_FILL);
    cell.alignment = { wrapText: true, vertical: "middle" };
    cell.border = thinBorder();
  });

  const freeRanges = buildFreeRangeReferenceRows(input);

  if (freeRanges.message) {
    worksheet.mergeCells(
      TREE_INVENTORY_FIRST_INPUT_ROW,
      1,
      TREE_INVENTORY_FIRST_INPUT_ROW,
      lastColumnNumber,
    );
    const messageCell = worksheet.getCell(TREE_INVENTORY_FIRST_INPUT_ROW, 1);
    messageCell.value = freeRanges.message;
    messageCell.font = { italic: true };
    messageCell.alignment = { wrapText: true, vertical: "middle" };
    messageCell.border = thinBorder();
  } else {
    freeRanges.rows.forEach((referenceRow) => {
      const row = worksheet.addRow(referenceRow);
      row.eachCell((cell) => {
        cell.alignment = { wrapText: true, vertical: "top" };
        cell.border = thinBorder();
      });
    });
  }

  worksheet.getRow(1).height = 24;
  worksheet.getRow(2).height = 40;
  worksheet.getRow(3).height = 34;
  worksheet.getRow(TREE_INVENTORY_HUMAN_HEADER_ROW).height = 34;
  worksheet.views = [
    { state: "frozen", ySplit: TREE_INVENTORY_HUMAN_HEADER_ROW },
  ];
  worksheet.autoFilter = {
    from: {
      row: TREE_INVENTORY_HUMAN_HEADER_ROW,
      column: 1,
    },
    to: {
      row: TREE_INVENTORY_HUMAN_HEADER_ROW,
      column: lastColumnNumber,
    },
  };
}

function buildMetadataSheet(
  worksheet: ExcelJS.Worksheet,
  input: GenerateTreeInventoryTemplateInput,
) {
  worksheet.columns = [
    { header: "field", key: "field", width: 32 },
    { header: "value", key: "value", width: 54 },
  ];

  const metadataValues = {
    xlsx_contract_version: TREE_INVENTORY_XLSX_CONTRACT_VERSION,
    canonical_contract_version: TREE_INVENTORY_CANONICAL_CONTRACT_VERSION,
    generated_at: input.generated_at,
    generated_by_profile_id: input.generated_by_profile_id,
    orchard_id: input.orchard.id,
    orchard_name: input.orchard.name,
    plot_id: input.plot.id,
    plot_code: input.plot.code ?? null,
    plot_name: input.plot.name,
    plot_layout_type: input.plot.layout_type,
    import_mode: TREE_INVENTORY_IMPORT_MODES[0],
    allow_new_varieties: false,
    conflict_strategy: TREE_INVENTORY_CONFLICT_STRATEGIES[0],
  } satisfies Record<TreeInventoryMetadataField, string | boolean | null>;

  for (const field of TREE_INVENTORY_METADATA_FIELDS) {
    const row = worksheet.addRow({
      field,
      value: metadataValues[field],
    });

    row.hidden = isTechnicalMetadataField(field);
  }

  worksheet.getRow(1).font = { bold: true };
}

function buildDictionarySheet(
  worksheet: ExcelJS.Worksheet,
  input: GenerateTreeInventoryTemplateInput,
): DictionaryRanges {
  const species = buildSpeciesList(input.varieties);
  const varieties = [...input.varieties].sort(compareVarieties);
  const plotCode = getTemplatePlotCode(input.plot);

  worksheet.columns = [
    { header: "species", key: "species", width: 18 },
    { header: "variety_confidence", key: "variety_confidence", width: 22 },
    { header: "condition_status", key: "condition_status", width: 20 },
    { header: "exception_type", key: "exception_type", width: 24 },
    { header: "boolean", key: "boolean", width: 12 },
    { header: "variety_id", key: "variety_id", width: 38, hidden: true },
    { header: "variety_species", key: "variety_species", width: 18 },
    { header: "variety_name", key: "variety_name", width: 24 },
    { header: "plot_id", key: "plot_id", width: 38, hidden: true },
    { header: "plot_code", key: "plot_code", width: 18 },
    { header: "plot_name", key: "plot_name", width: 24 },
    { header: "plot_layout_type", key: "plot_layout_type", width: 18 },
    { header: "plot_status", key: "plot_status", width: 16 },
  ];

  fillColumnValues(worksheet, 1, species);
  fillColumnValues(worksheet, 2, TREE_INVENTORY_VARIETY_CONFIDENCES);
  fillColumnValues(worksheet, 3, TREE_INVENTORY_TREE_CONDITION_STATUSES);
  fillColumnValues(worksheet, 4, TREE_INVENTORY_EXCEPTION_TYPES);
  fillColumnValues(worksheet, 5, ["true", "false"]);

  varieties.forEach((variety, index) => {
    const rowNumber = index + 2;
    worksheet.getCell(rowNumber, 6).value = variety.id;
    worksheet.getCell(rowNumber, 7).value = variety.species;
    worksheet.getCell(rowNumber, 8).value = variety.name;
  });

  worksheet.getCell(2, 9).value = input.plot.id;
  worksheet.getCell(2, 10).value = plotCode;
  worksheet.getCell(2, 11).value = input.plot.name;
  worksheet.getCell(2, 12).value = input.plot.layout_type;
  worksheet.getCell(2, 13).value = input.plot.status ?? "active";
  worksheet.getRow(1).font = { bold: true };

  return {
    species: buildListFormula("SLOWNIKI", "A", 2, species.length),
    variety_confidences: buildListFormula(
      "SLOWNIKI",
      "B",
      2,
      TREE_INVENTORY_VARIETY_CONFIDENCES.length,
    ),
    condition_statuses: buildListFormula(
      "SLOWNIKI",
      "C",
      2,
      TREE_INVENTORY_TREE_CONDITION_STATUSES.length,
    ),
    exception_types: buildListFormula(
      "SLOWNIKI",
      "D",
      2,
      TREE_INVENTORY_EXCEPTION_TYPES.length,
    ),
    booleans: buildListFormula("SLOWNIKI", "E", 2, 2),
    varieties: buildListFormula("SLOWNIKI", "H", 2, varieties.length || 1),
    plot_codes: buildListFormula("SLOWNIKI", "J", 2, 1),
  };
}

function buildSegmentsSheet(
  worksheet: ExcelJS.Worksheet,
  input: GenerateTreeInventoryTemplateInput,
  ranges: DictionaryRanges,
) {
  configureContractColumns(worksheet, TREE_INVENTORY_SEGMENT_FIELDS, {
    widths: segmentWidths,
    hidden: hiddenSegmentFields,
    locked: lockedSegmentFields,
  });

  configureHumanInputSheet(worksheet, TREE_INVENTORY_SEGMENT_FIELDS, {
    title: "NASADZENIA - wpisuj ciagle fragmenty rzedow",
    help: `Dzialka: ${input.plot.name} (${getTemplatePlotCode(input.plot)}). Wpisuj dane od wiersza ${TREE_INVENTORY_FIRST_INPUT_ROW}. Pojedyncze braki i odstepstwa wpisuj w arkuszu WYJATKI.`,
    labels: segmentHumanLabels,
  });
  applySegmentRangeValidations(worksheet, ranges);
}

function buildExceptionsSheet(
  worksheet: ExcelJS.Worksheet,
  input: GenerateTreeInventoryTemplateInput,
  ranges: DictionaryRanges,
) {
  configureContractColumns(worksheet, TREE_INVENTORY_EXCEPTION_FIELDS, {
    widths: exceptionWidths,
    hidden: hiddenExceptionFields,
    locked: lockedExceptionFields,
  });

  configureHumanInputSheet(worksheet, TREE_INVENTORY_EXCEPTION_FIELDS, {
    title: "WYJATKI - pojedyncze braki i odstepstwa",
    help: `Dzialka: ${input.plot.name} (${getTemplatePlotCode(input.plot)}). Wpisuj pojedyncze odstepstwa od NASADZENIA. Przy replacement poza segmentem podaj gatunek i dane odmiany.`,
    labels: exceptionHumanLabels,
  });
  applyExceptionRangeValidations(worksheet, ranges);
}

function configureContractColumns<TField extends string>(
  worksheet: ExcelJS.Worksheet,
  fields: readonly TField[],
  options: {
    widths: Record<TField, number>;
    hidden: ReadonlySet<TField>;
    locked: ReadonlySet<TField>;
  },
) {
  worksheet.columns = fields.map((field) => ({
    header: field,
    key: field,
    width: options.widths[field],
    hidden: options.hidden.has(field),
    protection: options.locked.has(field)
      ? { locked: true }
      : { locked: false },
  }));
}

function configureHumanInputSheet<TField extends string>(
  worksheet: ExcelJS.Worksheet,
  fields: readonly TField[],
  options: {
    title: string;
    help: string;
    labels: Record<TField, string>;
  },
) {
  const lastColumnNumber = fields.length;
  const technicalHeader = worksheet.getRow(TREE_INVENTORY_TECHNICAL_HEADER_ROW);
  technicalHeader.hidden = true;
  technicalHeader.eachCell((cell) => {
    cell.protection = { locked: true };
  });

  worksheet.mergeCells(
    TREE_INVENTORY_HUMAN_TITLE_ROW,
    1,
    TREE_INVENTORY_HUMAN_TITLE_ROW,
    lastColumnNumber,
  );
  worksheet.mergeCells(
    TREE_INVENTORY_HUMAN_HELP_ROW,
    1,
    TREE_INVENTORY_HUMAN_HELP_ROW,
    lastColumnNumber,
  );

  const titleCell = worksheet.getCell(TREE_INVENTORY_HUMAN_TITLE_ROW, 1);
  titleCell.value = options.title;
  titleCell.font = { bold: true, size: 14 };
  titleCell.fill = solidFill(INPUT_SHEET_TITLE_FILL);
  titleCell.alignment = { wrapText: true, vertical: "middle" };
  titleCell.protection = { locked: true };

  const helpCell = worksheet.getCell(TREE_INVENTORY_HUMAN_HELP_ROW, 1);
  helpCell.value = options.help;
  helpCell.fill = solidFill(INPUT_SHEET_HELP_FILL);
  helpCell.alignment = { wrapText: true, vertical: "top" };
  helpCell.protection = { locked: true };

  fields.forEach((field, index) => {
    const cell = worksheet.getCell(TREE_INVENTORY_HUMAN_HEADER_ROW, index + 1);
    cell.value = options.labels[field];
    cell.font = { bold: true, color: { argb: INPUT_SHEET_HEADER_FONT } };
    cell.fill = solidFill(INPUT_SHEET_HEADER_FILL);
    cell.alignment = { wrapText: true, vertical: "middle" };
    cell.border = thinBorder();
    cell.protection = { locked: true };
  });

  worksheet.getRow(TREE_INVENTORY_HUMAN_TITLE_ROW).height = 24;
  worksheet.getRow(TREE_INVENTORY_HUMAN_HELP_ROW).height = 36;
  worksheet.getRow(TREE_INVENTORY_HUMAN_HEADER_ROW).height = 34;
  worksheet.views = [
    { state: "frozen", ySplit: TREE_INVENTORY_HUMAN_HEADER_ROW },
  ];
  worksheet.autoFilter = {
    from: {
      row: TREE_INVENTORY_HUMAN_HEADER_ROW,
      column: 1,
    },
    to: {
      row: TREE_INVENTORY_HUMAN_HEADER_ROW,
      column: lastColumnNumber,
    },
  };
}

function applySegmentRangeValidations(
  worksheet: ExcelJS.Worksheet,
  ranges: DictionaryRanges,
) {
  const endRow = TREE_INVENTORY_FIRST_INPUT_ROW + SEGMENT_TEMPLATE_ROWS - 1;
  applyListValidationRange(
    worksheet,
    segmentColumnNumbers.plot_code,
    endRow,
    ranges.plot_codes,
  );
  applyPositiveIntegerValidationRange(
    worksheet,
    segmentColumnNumbers.row_number,
    segmentColumnNumbers.to_position,
    endRow,
  );
  applyListValidationRange(
    worksheet,
    segmentColumnNumbers.species,
    endRow,
    ranges.species,
  );
  applyListValidationRange(
    worksheet,
    segmentColumnNumbers.variety_name,
    endRow,
    ranges.varieties,
  );
  applyListValidationRange(
    worksheet,
    segmentColumnNumbers.variety_confidence,
    endRow,
    ranges.variety_confidences,
  );
  applyListValidationRange(
    worksheet,
    segmentColumnNumbers.condition_status,
    endRow,
    ranges.condition_statuses,
  );
  applyListValidationRange(
    worksheet,
    segmentColumnNumbers.location_verified,
    endRow,
    ranges.booleans,
  );
}

function applyExceptionRangeValidations(
  worksheet: ExcelJS.Worksheet,
  ranges: DictionaryRanges,
) {
  const endRow = TREE_INVENTORY_FIRST_INPUT_ROW + EXCEPTION_TEMPLATE_ROWS - 1;
  applyListValidationRange(
    worksheet,
    exceptionColumnNumbers.plot_code,
    endRow,
    ranges.plot_codes,
  );
  applyPositiveIntegerValidationRange(
    worksheet,
    exceptionColumnNumbers.row_number,
    exceptionColumnNumbers.position_in_row,
    endRow,
  );
  applyListValidationRange(
    worksheet,
    exceptionColumnNumbers.exception_type,
    endRow,
    ranges.exception_types,
  );
  applyListValidationRange(
    worksheet,
    exceptionColumnNumbers.species,
    endRow,
    ranges.species,
  );
  applyListValidationRange(
    worksheet,
    exceptionColumnNumbers.variety_name,
    endRow,
    ranges.varieties,
  );
  applyListValidationRange(
    worksheet,
    exceptionColumnNumbers.variety_confidence,
    endRow,
    ranges.variety_confidences,
  );
  applyListValidationRange(
    worksheet,
    exceptionColumnNumbers.condition_status,
    endRow,
    ranges.condition_statuses,
  );
  applyListValidationRange(
    worksheet,
    exceptionColumnNumbers.location_verified,
    endRow,
    ranges.booleans,
  );
}

function applyListValidationRange(
  worksheet: ExcelJS.Worksheet,
  columnNumber: number,
  endRow: number,
  formula: string,
) {
  addDataValidation(
    worksheet,
    `${columnNumberToName(columnNumber)}${TREE_INVENTORY_FIRST_INPUT_ROW}:${columnNumberToName(columnNumber)}${endRow}`,
    {
      type: "list",
      allowBlank: true,
      formulae: [formula],
    },
  );
}

function applyPositiveIntegerValidationRange(
  worksheet: ExcelJS.Worksheet,
  fromColumnNumber: number,
  toColumnNumber: number,
  endRow: number,
) {
  addDataValidation(
    worksheet,
    `${columnNumberToName(fromColumnNumber)}${TREE_INVENTORY_FIRST_INPUT_ROW}:${columnNumberToName(toColumnNumber)}${endRow}`,
    {
      type: "whole",
      operator: "greaterThanOrEqual",
      allowBlank: true,
      formulae: [1],
    },
  );
}

function addDataValidation(
  worksheet: ExcelJS.Worksheet,
  address: string,
  validation: ExcelJS.DataValidation,
) {
  (
    worksheet as ExcelJS.Worksheet & {
      dataValidations: {
        add: (range: string, dataValidation: ExcelJS.DataValidation) => void;
      };
    }
  ).dataValidations.add(address, validation);
}

type PositionedExistingTree = TreeInventoryTemplateExistingTree & {
  row_number: number;
  position_in_row: number;
};

type ExistingPlantingReferenceWorkGroup = ExistingPlantingReferenceRow & {
  group_key: string;
  location_verified_values: boolean[];
  note_values: string[];
};

function buildExistingPlantingReferenceRows(
  trees: readonly TreeInventoryTemplateExistingTree[],
): ExistingPlantingReferenceRow[] {
  const activeTrees = trees.filter(isActiveExistingTree);
  const positionedTrees = activeTrees
    .filter(isPositionedExistingTree)
    .sort(comparePositionedExistingTrees);
  const groups: ExistingPlantingReferenceWorkGroup[] = [];

  for (const tree of positionedTrees) {
    const groupKey = buildExistingPlantingGroupKey(tree);
    const lastGroup = groups[groups.length - 1];

    if (
      lastGroup &&
      lastGroup.group_key === groupKey &&
      lastGroup.to_position === tree.position_in_row - 1
    ) {
      lastGroup.to_position = tree.position_in_row;
      lastGroup.trees_count += 1;
      lastGroup.location_verified_values.push(tree.location_verified === true);
      lastGroup.note_values.push(...buildExistingTreeContextNotes(tree));
      continue;
    }

    groups.push({
      group_key: groupKey,
      section_name: normalizeOptionalText(tree.section_name),
      row_number: tree.row_number,
      from_position: tree.position_in_row,
      to_position: tree.position_in_row,
      trees_count: 1,
      species: normalizeOptionalText(tree.species) ?? "Nie podano",
      variety_name: normalizeOptionalText(tree.variety_name) ?? "Nie podano",
      condition_status: formatReferenceCondition(tree.condition_status),
      rootstock: normalizeOptionalText(tree.rootstock),
      planted_at: normalizeOptionalText(tree.planted_at),
      location_verified: null,
      notes: null,
      location_verified_values: [tree.location_verified === true],
      note_values: buildExistingTreeContextNotes(tree),
    });
  }

  const groupedRows = groups.map((group) => ({
    section_name: group.section_name,
    row_number: group.row_number,
    from_position: group.from_position,
    to_position: group.to_position,
    trees_count: group.trees_count,
    species: group.species,
    variety_name: group.variety_name,
    condition_status: group.condition_status,
    rootstock: group.rootstock,
    planted_at: group.planted_at,
    location_verified: formatReferenceLocationVerification(
      group.location_verified_values,
    ),
    notes: summarizeReferenceNotes(group.note_values),
  }));
  const unpositionedRows = activeTrees
    .filter((tree) => !isPositionedExistingTree(tree))
    .sort(compareUnpositionedExistingTrees)
    .map(buildUnpositionedExistingTreeReferenceRow);

  return [...groupedRows, ...unpositionedRows];
}

function buildFreeRangeReferenceRows(input: GenerateTreeInventoryTemplateInput):
  | { rows: FreeRangeReferenceRow[]; message: null }
  | { rows: []; message: string } {
  const rowCount = getPositiveInteger(input.plot.default_row_count);
  const treesPerRow = getPositiveInteger(input.plot.default_trees_per_row);

  if (rowCount == null || treesPerRow == null) {
    return {
      rows: [],
      message:
        "Nie mozna wyliczyc wolnych zakresow: uzupelnij w ustawieniach dzialki liczbe rzedow i liczbe drzew w rzedzie.",
    };
  }

  const rows: FreeRangeReferenceRow[] = [];
  const positionedTreesByRow = new Map<number, PositionedExistingTree[]>();
  const rowNumbersOutsideDefaults = new Set<number>();
  const activePositionedTrees = (input.existing_trees ?? [])
    .filter(isActiveExistingTree)
    .filter(isPositionedExistingTree);

  for (const tree of activePositionedTrees) {
    if (tree.row_number > rowCount) {
      rowNumbersOutsideDefaults.add(tree.row_number);
      continue;
    }

    const rowTrees = positionedTreesByRow.get(tree.row_number) ?? [];
    rowTrees.push(tree);
    positionedTreesByRow.set(tree.row_number, rowTrees);
  }

  let truncated = false;
  const appendRow = (row: FreeRangeReferenceRow) => {
    if (rows.length >= FREE_RANGE_REFERENCE_ROW_LIMIT) {
      truncated = true;
      return false;
    }

    rows.push(row);
    return true;
  };

  for (let rowNumber = 1; rowNumber <= rowCount; rowNumber += 1) {
    const rowTrees = positionedTreesByRow.get(rowNumber) ?? [];
    const occupiedPositions = uniqueSortedNumbers(
      rowTrees
        .map((tree) => tree.position_in_row)
        .filter((position) => position <= treesPerRow),
    );
    const positionsOutsideDefaultRange = uniqueSortedNumbers(
      rowTrees
        .map((tree) => tree.position_in_row)
        .filter((position) => position > treesPerRow),
    );
    const freeRanges = buildContiguousFreeRanges(
      occupiedPositions,
      treesPerRow,
    );
    const sectionContext = formatReferenceSectionContext(rowTrees);
    const sharedNotes = buildFreeRangeSharedNotes({
      occupiedPositions,
      positionsOutsideDefaultRange,
      treesPerRow,
    });

    if (freeRanges.length === 0) {
      if (
        !appendRow({
          row_number: rowNumber,
          from_position: null,
          to_position: null,
          free_positions_count: 0,
          section_context: sectionContext,
          occupied_positions_count: occupiedPositions.length,
          notes: joinReferenceNotes([
            "Brak wolnych pozycji w domyslnym zakresie.",
            ...sharedNotes,
          ]),
        })
      ) {
        break;
      }

      continue;
    }

    for (const range of freeRanges) {
      if (
        !appendRow({
          row_number: rowNumber,
          from_position: range.from_position,
          to_position: range.to_position,
          free_positions_count: range.to_position - range.from_position + 1,
          section_context: sectionContext,
          occupied_positions_count: occupiedPositions.length,
          notes: joinReferenceNotes([
            occupiedPositions.length === 0 &&
            range.from_position === 1 &&
            range.to_position === treesPerRow
              ? "Caly domyslny rzad jest pusty."
              : "Potencjalnie wolny zakres.",
            ...sharedNotes,
          ]),
        })
      ) {
        break;
      }
    }

    if (truncated) {
      break;
    }
  }

  const rowOutsideDefaultsNote = formatRowsOutsideDefaultsNote(
    rowNumbersOutsideDefaults,
  );

  if (rowOutsideDefaultsNote) {
    appendRow({
      row_number: null,
      from_position: null,
      to_position: null,
      free_positions_count: null,
      section_context: null,
      occupied_positions_count: null,
      notes: rowOutsideDefaultsNote,
    });
  }

  if (truncated) {
    rows.push({
      row_number: null,
      from_position: null,
      to_position: null,
      free_positions_count: null,
      section_context: null,
      occupied_positions_count: null,
      notes: `Lista zostala ucieta po ${FREE_RANGE_REFERENCE_ROW_LIMIT} wierszach, aby szablon pozostal lekki.`,
    });
  }

  return { rows, message: null };
}

function getPositiveInteger(value: number | null | undefined) {
  return Number.isInteger(value) && (value ?? 0) > 0 ? value ?? null : null;
}

function uniqueSortedNumbers(values: readonly number[]) {
  return [...new Set(values)].sort((first, second) => first - second);
}

function buildContiguousFreeRanges(
  occupiedPositions: readonly number[],
  treesPerRow: number,
) {
  const ranges: Array<{ from_position: number; to_position: number }> = [];
  let rangeStart = 1;

  for (const position of occupiedPositions) {
    if (position > treesPerRow) {
      break;
    }

    if (position > rangeStart) {
      ranges.push({
        from_position: rangeStart,
        to_position: position - 1,
      });
    }

    rangeStart = Math.max(rangeStart, position + 1);
  }

  if (rangeStart <= treesPerRow) {
    ranges.push({
      from_position: rangeStart,
      to_position: treesPerRow,
    });
  }

  return ranges;
}

function buildFreeRangeSharedNotes(input: {
  occupiedPositions: readonly number[];
  positionsOutsideDefaultRange: readonly number[];
  treesPerRow: number;
}) {
  const notes: string[] = [
    "Import nadal sprawdzi konflikty podczas uploadu.",
  ];

  if (input.positionsOutsideDefaultRange.length > 0) {
    notes.push(
      `W tym rzedzie sa aktywne drzewa poza domyslnym zakresem 1-${input.treesPerRow}: ${formatLimitedNumberList(input.positionsOutsideDefaultRange)}.`,
    );
  }

  return notes;
}

function formatReferenceSectionContext(
  trees: readonly TreeInventoryTemplateExistingTree[],
) {
  if (trees.length === 0) {
    return null;
  }

  const sections = [
    ...new Set(
      trees.map((tree) => normalizeOptionalText(tree.section_name) ?? "Bez sekcji"),
    ),
  ].sort(compareStrings);

  if (sections.length <= 3) {
    return sections.join(", ");
  }

  return `${sections.slice(0, 3).join(", ")}; +${sections.length - 3} wiecej`;
}

function formatRowsOutsideDefaultsNote(rowNumbers: ReadonlySet<number>) {
  if (rowNumbers.size === 0) {
    return null;
  }

  return `Istnieja aktywne drzewa poza domyslna liczba rzedow: ${formatLimitedNumberList([...rowNumbers].sort((first, second) => first - second))}.`;
}

function formatLimitedNumberList(values: readonly number[]) {
  const visibleValues = values.slice(0, 10);
  const hiddenCount = values.length - visibleValues.length;
  const suffix = hiddenCount > 0 ? `, +${hiddenCount} wiecej` : "";

  return `${visibleValues.join(", ")}${suffix}`;
}

function joinReferenceNotes(values: readonly string[]) {
  return values.filter((value) => value.length > 0).join(" ");
}

function isActiveExistingTree(tree: TreeInventoryTemplateExistingTree) {
  return tree.is_active && tree.condition_status !== "removed";
}

function isPositionedExistingTree(
  tree: TreeInventoryTemplateExistingTree,
): tree is PositionedExistingTree {
  return (
    Number.isInteger(tree.row_number) &&
    Number.isInteger(tree.position_in_row) &&
    (tree.row_number ?? 0) > 0 &&
    (tree.position_in_row ?? 0) > 0
  );
}

function buildExistingPlantingGroupKey(tree: PositionedExistingTree) {
  return JSON.stringify([
    normalizeOptionalText(tree.section_name),
    tree.row_number,
    normalizeOptionalText(tree.species),
    normalizeOptionalText(tree.variety_id),
    normalizeOptionalText(tree.variety_name),
    tree.condition_status,
    normalizeOptionalText(tree.rootstock),
    normalizeOptionalText(tree.planted_at),
  ]);
}

function buildUnpositionedExistingTreeReferenceRow(
  tree: TreeInventoryTemplateExistingTree,
): ExistingPlantingReferenceRow {
  return {
    section_name: normalizeOptionalText(tree.section_name),
    row_number: Number.isInteger(tree.row_number) ? tree.row_number ?? null : null,
    from_position: Number.isInteger(tree.position_in_row)
      ? tree.position_in_row ?? null
      : null,
    to_position: Number.isInteger(tree.position_in_row)
      ? tree.position_in_row ?? null
      : null,
    trees_count: 1,
    species: normalizeOptionalText(tree.species) ?? "Nie podano",
    variety_name: normalizeOptionalText(tree.variety_name) ?? "Nie podano",
    condition_status: formatReferenceCondition(tree.condition_status),
    rootstock: normalizeOptionalText(tree.rootstock),
    planted_at: normalizeOptionalText(tree.planted_at),
    location_verified: formatReferenceLocationVerification([
      tree.location_verified === true,
    ]),
    notes: summarizeReferenceNotes(buildExistingTreeContextNotes(tree)),
  };
}

function buildExistingTreeContextNotes(tree: TreeInventoryTemplateExistingTree) {
  const values: string[] = [];

  if (!isPositionedExistingTree(tree)) {
    values.push("Brak numeru rzedu lub pozycji");
  }

  const notes = normalizeOptionalText(tree.notes);

  if (notes) {
    values.push(notes);
  }

  return values;
}

function comparePositionedExistingTrees(
  first: PositionedExistingTree,
  second: PositionedExistingTree,
) {
  return (
    compareOptionalStrings(first.section_name, second.section_name) ||
    first.row_number - second.row_number ||
    first.position_in_row - second.position_in_row ||
    compareOptionalStrings(first.species, second.species) ||
    compareOptionalStrings(first.variety_name, second.variety_name) ||
    compareStrings(first.id, second.id)
  );
}

function compareUnpositionedExistingTrees(
  first: TreeInventoryTemplateExistingTree,
  second: TreeInventoryTemplateExistingTree,
) {
  return (
    compareOptionalStrings(first.section_name, second.section_name) ||
    compareOptionalStrings(first.species, second.species) ||
    compareOptionalStrings(first.variety_name, second.variety_name) ||
    compareStrings(first.id, second.id)
  );
}

function formatReferenceCondition(condition: TreeConditionStatus) {
  return `${getTreeConditionLabel(condition)} (${condition})`;
}

function formatReferenceLocationVerification(values: readonly boolean[]) {
  const uniqueValues = new Set(values);

  if (uniqueValues.size > 1) {
    return "Mieszana";
  }

  return uniqueValues.has(true) ? "Sprawdzona" : "Niepotwierdzona";
}

function summarizeReferenceNotes(values: readonly string[]) {
  const uniqueValues = [
    ...new Set(
      values
        .map((value) => normalizeOptionalText(value))
        .filter((value): value is string => value != null),
    ),
  ];

  if (uniqueValues.length === 0) {
    return null;
  }

  const visibleValues = uniqueValues.slice(0, 3);
  const hiddenCount = uniqueValues.length - visibleValues.length;

  return hiddenCount > 0
    ? `${visibleValues.join("; ")}; +${hiddenCount} wiecej`
    : visibleValues.join("; ");
}

function normalizeOptionalText(value: string | null | undefined) {
  const normalized = value?.trim();

  return normalized && normalized.length > 0 ? normalized : null;
}

function solidFill(color: string): ExcelJS.Fill {
  return {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: color },
  };
}

function thinBorder(): Partial<ExcelJS.Borders> {
  return {
    top: { style: "thin", color: { argb: INPUT_SHEET_BORDER_COLOR } },
    left: { style: "thin", color: { argb: INPUT_SHEET_BORDER_COLOR } },
    bottom: { style: "thin", color: { argb: INPUT_SHEET_BORDER_COLOR } },
    right: { style: "thin", color: { argb: INPUT_SHEET_BORDER_COLOR } },
  };
}

function columnNumberToName(columnNumber: number) {
  let value = columnNumber;
  let name = "";

  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }

  return name;
}

function fillColumnValues(
  worksheet: ExcelJS.Worksheet,
  columnNumber: number,
  values: readonly string[],
) {
  values.forEach((value, index) => {
    worksheet.getCell(index + 2, columnNumber).value = value;
  });
}

function buildSpeciesList(varieties: TreeInventoryTemplateVariety[]) {
  const values = new Set<string>(SPECIES_PRESETS);
  const extras = varieties
    .map((variety) => variety.species.trim())
    .filter((species) => species.length > 0)
    .filter((species) => !values.has(species))
    .sort(compareStrings);

  extras.forEach((species) => values.add(species));

  return [...values];
}

function compareVarieties(
  first: TreeInventoryTemplateVariety,
  second: TreeInventoryTemplateVariety,
) {
  return (
    compareStrings(first.species, second.species) ||
    compareStrings(first.name, second.name) ||
    compareStrings(first.id, second.id)
  );
}

function compareStrings(first: string, second: string) {
  if (first < second) {
    return -1;
  }

  if (first > second) {
    return 1;
  }

  return 0;
}

function compareOptionalStrings(
  first: string | null | undefined,
  second: string | null | undefined,
) {
  return compareStrings(
    normalizeOptionalText(first) ?? "",
    normalizeOptionalText(second) ?? "",
  );
}

function buildListFormula(
  sheetName: string,
  column: string,
  startRow: number,
  itemCount: number,
) {
  const endRow = startRow + Math.max(itemCount, 1) - 1;

  return `'${sheetName}'!$${column}$${startRow}:$${column}$${endRow}`;
}

function buildColumnNumberMap<const TField extends string>(
  fields: readonly TField[],
) {
  return Object.fromEntries(
    fields.map((field, index) => [field, index + 1]),
  ) as Record<TField, number>;
}

function getTemplatePlotCode(plot: TreeInventoryTemplatePlot) {
  return plot.code || plot.name;
}

function isTechnicalMetadataField(field: TreeInventoryMetadataField) {
  return field.endsWith("_id");
}

function slugifyTemplateFileNamePart(value: string) {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "plot";
}

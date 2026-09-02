import ExcelJS from "exceljs";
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
import type { PlotLayoutType, PlotStatus } from "@/types/contracts";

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
};

export type TreeInventoryTemplateVariety = {
  id: string;
  orchard_id?: string | null;
  species: string;
  name: string;
};

export type GenerateTreeInventoryTemplateInput = {
  orchard: TreeInventoryTemplateOrchard;
  plot: TreeInventoryTemplatePlot;
  varieties: TreeInventoryTemplateVariety[];
  generated_at: string;
  generated_by_profile_id: string;
};

export const TREE_INVENTORY_TEMPLATE_FILE_EXTENSION = "xlsx" as const;
export const TREE_INVENTORY_TEMPLATE_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" as const;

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
  variety_confidence: "Pewnosc odmiany",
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
}

function createWorksheets(workbook: ExcelJS.Workbook) {
  const instruction = workbook.addWorksheet("INSTRUKCJA");
  const metadata = workbook.addWorksheet("METADANE", { state: "hidden" });
  const segments = workbook.addWorksheet("NASADZENIA");
  const exceptions = workbook.addWorksheet("WYJATKI");
  const dictionaries = workbook.addWorksheet("SLOWNIKI", {
    state: "veryHidden",
  });

  const created = [
    instruction,
    metadata,
    segments,
    exceptions,
    dictionaries,
  ].map((worksheet) => worksheet.name);

  if (created.join("|") !== TREE_INVENTORY_REQUIRED_WORKSHEETS.join("|")) {
    throw new Error("Tree inventory template worksheet order drifted.");
  }

  return {
    instruction,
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
    "Np. pozycja 7 = brak drzewa.",
  ]);
  worksheet.addRow([
    "5",
    "Nie zmieniaj ukrytych arkuszy ani kolumn technicznych.",
    "Backend ponownie sprawdzi sad, dzialke, odmiany i konflikty.",
  ]);

  worksheet.getRow(5).font = { bold: true };
  worksheet.getRow(5).fill = solidFill(INPUT_SHEET_HEADER_FILL);
  worksheet.getRow(5).font = { bold: true, color: { argb: INPUT_SHEET_HEADER_FONT } };
  worksheet.eachRow((row) => {
    row.alignment = { wrapText: true, vertical: "top" };
  });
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
    help: `Dzialka: ${input.plot.name} (${getTemplatePlotCode(input.plot)}). Wpisuj tylko pojedyncze pozycje, ktore roznia sie od opisu w NASADZENIA.`,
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

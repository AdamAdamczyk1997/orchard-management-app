import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const resolveActiveOrchardContextMock = vi.fn();
const readPlotByIdForOrchardMock = vi.fn();
const listTreesForPlotInOrchardMock = vi.fn();
const listVarietiesForOrchardMock = vi.fn();
const generateTreeInventoryTemplateBufferMock = vi.fn();
const buildTreeInventoryTemplateFileNameMock = vi.fn();

vi.mock("@/lib/orchard-context/resolve-active-orchard", () => ({
  resolveActiveOrchardContext: resolveActiveOrchardContextMock,
}));

vi.mock("@/lib/orchard-data/plots", () => ({
  readPlotByIdForOrchard: readPlotByIdForOrchardMock,
}));

vi.mock("@/lib/orchard-data/trees", () => ({
  listTreesForPlotInOrchard: listTreesForPlotInOrchardMock,
}));

vi.mock("@/lib/orchard-data/varieties", () => ({
  listVarietiesForOrchard: listVarietiesForOrchardMock,
}));

vi.mock("@/lib/tree-inventory-import/template-generator.server", () => ({
  TREE_INVENTORY_TEMPLATE_CONTENT_TYPE:
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  buildTreeInventoryTemplateFileName: buildTreeInventoryTemplateFileNameMock,
  generateTreeInventoryTemplateBuffer: generateTreeInventoryTemplateBufferMock,
}));

function buildRequest(url: string) {
  return {
    nextUrl: new URL(url),
  } as NextRequest;
}

describe("tree inventory template download route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-02T10:30:00.000Z"));

    resolveActiveOrchardContextMock.mockResolvedValue({
      authenticated: true,
      orchard: {
        id: "orchard-1",
        name: "Sad testowy",
      },
      membership: {
        role: "owner",
      },
      profile: {
        id: "profile-1",
      },
    });
    readPlotByIdForOrchardMock.mockResolvedValue({
      id: "plot-1",
      orchard_id: "orchard-1",
      name: "Kwatera Polnocna",
      code: "MAIN-N",
      status: "active",
      layout_type: "rows",
      default_row_count: 8,
      default_trees_per_row: 180,
    });
    listVarietiesForOrchardMock.mockResolvedValue([
      {
        id: "variety-1",
        orchard_id: "orchard-1",
        species: "Apple",
        name: "Ligol",
      },
    ]);
    listTreesForPlotInOrchardMock.mockResolvedValue([
      {
        id: "tree-active",
        orchard_id: "orchard-1",
        plot_id: "plot-1",
        species: "Apple",
        variety_id: "variety-1",
        variety_name: "Ligol",
        section_name: "A",
        row_number: 1,
        position_in_row: 1,
        condition_status: "good",
        is_active: true,
      },
      {
        id: "tree-inactive",
        orchard_id: "orchard-1",
        plot_id: "plot-1",
        species: "Apple",
        variety_id: "variety-1",
        variety_name: "Ligol",
        section_name: "A",
        row_number: 1,
        position_in_row: 2,
        condition_status: "good",
        is_active: false,
      },
      {
        id: "tree-removed",
        orchard_id: "orchard-1",
        plot_id: "plot-1",
        species: "Apple",
        variety_id: "variety-1",
        variety_name: "Ligol",
        section_name: "A",
        row_number: 1,
        position_in_row: 3,
        condition_status: "removed",
        is_active: true,
      },
    ]);
    generateTreeInventoryTemplateBufferMock.mockResolvedValue(Buffer.from("xlsx"));
    buildTreeInventoryTemplateFileNameMock.mockReturnValue(
      "tree_inventory_v1_main-n_2026-09-02.xlsx",
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("passes active existing trees from the selected plot into template generation", async () => {
    const { GET } = await import("@/app/(app)/trees/import/template/route");

    const response = await GET(
      buildRequest("http://localhost/trees/import/template?plot_id=plot-1"),
    );

    expect(response.status).toBe(200);
    expect(listTreesForPlotInOrchardMock).toHaveBeenCalledWith(
      "orchard-1",
      "plot-1",
    );
    expect(generateTreeInventoryTemplateBufferMock).toHaveBeenCalledWith(
      expect.objectContaining({
        plot: expect.objectContaining({
          default_row_count: 8,
          default_trees_per_row: 180,
        }),
        existing_trees: [
          expect.objectContaining({
            id: "tree-active",
            row_number: 1,
            position_in_row: 1,
          }),
        ],
      }),
    );
    expect(response.headers.get("Content-Disposition")).toContain(
      "tree_inventory_v1_main-n_2026-09-02.xlsx",
    );
  });
});

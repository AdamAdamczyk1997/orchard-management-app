import { describe, expect, it } from "vitest";
// @ts-expect-error -- tooling helper is plain ESM and verified at runtime
import { fetchBaselineQaSnapshot } from "../../scripts/check-baseline-qa-status.mjs";

type Row = Record<string, unknown>;

// Simulate PostgREST's row cap, including for unpaginated queries.
function createCappedClient(
  tables: Record<string, Row[]>,
  { pageCap = 1000, failFrom = Infinity } = {},
) {
  return {
    auth: { admin: { listUsers: async () => ({ data: { users: [] }, error: null }) } },
    from(table: string) {
      let start = 0;
      let end = pageCap - 1;
      let rows = tables[table] ?? [];
      const query = {
        select: () => query,
        order(column: string) {
          rows = [...rows].sort((a, b) => String(a[column]).localeCompare(String(b[column])));
          return query;
        },
        range(from: number, to: number) {
          start = from;
          end = Math.min(to, from + pageCap - 1);
          return query;
        },
        then(resolve: (value: unknown) => unknown) {
          return Promise.resolve(start >= failFrom
            ? { data: null, error: new Error("Page read failed") }
            : { data: rows.slice(start, end + 1), error: null }).then(resolve);
        },
      };
      return query;
    },
  };
}

describe("baseline QA snapshot reads", () => {
  it("counts baseline rows after over 1000 ignored PERF rows with a lower API page cap", async () => {
    const trees = [
      ...Array.from({ length: 1100 }, (_, index) => ({
        id: `a-${String(index).padStart(4, "0")}`, orchard_id: "perf",
      })),
      ...Array.from({ length: 45 }, (_, index) => ({
        id: `z-${index}`, orchard_id: "main",
      })),
    ];
    const snapshot = await fetchBaselineQaSnapshot(createCappedClient({
      orchards: [{ id: "main", code: "MAIN" }, { id: "perf", code: "PERF" }],
      trees,
    }, { pageCap: 600 }));

    expect(snapshot.totals.trees).toBe(45);
    expect(snapshot.byOrchard.MAIN.trees).toBe(45);
    expect(snapshot.byOrchard.PERF).toBeUndefined();
  });

  it("includes non-baseline drift beyond the first page", async () => {
    const snapshot = await fetchBaselineQaSnapshot(createCappedClient({
      orchards: [{ id: "main", code: "MAIN" }],
      trees: Array.from({ length: 1001 }, (_, index) => ({
        id: String(index).padStart(4, "0"), orchard_id: "main",
      })),
    }));

    expect(snapshot.totals.trees).toBe(1001);
  });

  it("fails instead of reporting a partial snapshot when a later page fails", async () => {
    await expect(fetchBaselineQaSnapshot(createCappedClient({
      trees: Array.from({ length: 1000 }, (_, index) => ({ id: String(index) })),
    }, { failFrom: 1000 }))).rejects.toThrow("Page read failed");
  });
});

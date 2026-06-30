import { describe, expect, it } from "vitest";
import { OfflineMappingInferer } from "@/core/infrastructure/inference/OfflineMappingInferer";
import type {
  MappingProposal,
  RawRow,
} from "@/core/aggregates/data_quality/public/entities/Mapping";

const SAMPLE: RawRow[] = [
  { item: "A-123", warehouse: "DC_01", available_stock: "120 units", weekly_sales: "80", target_cov: "3w" },
  { sku_code: "A123", site: "DC-01", qty: 40, avg_weekly_demand: 80, target_coverage_weeks: 3 },
  { item: "", warehouse: "DC-02", available_stock: -20, weekly_sales: 50, target_cov: 4 },
  { item: "B456", warehouse: "DC-02", available_stock: 900, weekly_sales: 0, target_cov: 4 },
  { item: "C789", warehouse: "dc02", available_stock: "1,200", weekly_sales: "300 units/week", target_cov: "four" },
];

function fieldByName(proposal: MappingProposal, name: string) {
  return proposal.fields.find((f) => f.targetField === name);
}

describe("OfflineMappingInferer", () => {
  it("maps every canonical field from the exercise dataset", async () => {
    const proposal = await new OfflineMappingInferer().inferMapping(SAMPLE);
    expect(proposal.sampleRowCount).toBe(5);
    expect(proposal.fields.map((f) => f.targetField)).toEqual([
      "sku",
      "location",
      "quantityOnHand",
      "weeklyDemand",
      "targetCoverageWeeks",
    ]);
  });

  it("orders the multiple sources by priority and gives each a transform pipeline", async () => {
    const proposal = await new OfflineMappingInferer().inferMapping(SAMPLE);

    const sku = fieldByName(proposal, "sku");
    expect(sku?.sources.map((s) => s.sourceColumn)).toEqual(["item", "sku_code"]); // priority order
    expect(sku?.sources[0]!.transforms.some((t) => t.op === "stripChars")).toBe(true);

    const location = fieldByName(proposal, "location");
    expect(location?.sources.map((s) => s.sourceColumn)).toEqual(["warehouse", "site"]);
    expect(location?.sources[0]!.transforms.some((t) => t.op === "regexReplace")).toBe(true);
  });

  it("uses extractNumber + rejectNegative for quantity", async () => {
    const proposal = await new OfflineMappingInferer().inferMapping(SAMPLE);
    const qty = fieldByName(proposal, "quantityOnHand");
    const ops = qty?.sources[0]!.transforms.map((t) => t.op);
    expect(ops).toContain("extractNumber");
    expect(ops).toContain("rejectNegative");
  });

  it("flags target coverage as lower-confidence because of the ambiguous 'four'", async () => {
    const proposal = await new OfflineMappingInferer().inferMapping(SAMPLE);
    expect(fieldByName(proposal, "targetCoverageWeeks")!.confidence).toBeLessThan(0.8);
  });

  it("filters sources to columns present and recomputes unmapped columns", async () => {
    const subset: RawRow[] = [{ sku_code: "A123", notes: "n/a" }];
    const proposal = await new OfflineMappingInferer().inferMapping(subset);

    expect(fieldByName(proposal, "sku")?.sources.map((s) => s.sourceColumn)).toEqual(["sku_code"]);
    expect(fieldByName(proposal, "location")).toBeUndefined();
    expect(proposal.unmappedColumns).toContain("notes");
    expect(proposal.unmappedColumns).not.toContain("sku_code");
  });
});

import { describe, expect, it } from "vitest";
import { MappingEngine } from "@/core/aggregates/data_quality/public/engines/MappingEngine";
import type { MappingProposal, RawRow } from "@/core/aggregates/data_quality/public/entities/Mapping";
import { OfflineMappingInferer } from "@/core/infrastructure/inference/OfflineMappingInferer";

const SAMPLE: RawRow[] = [
  { item: "A-123", warehouse: "DC_01", available_stock: "120 units", weekly_sales: "80", target_cov: "3w" },
  { sku_code: "A123", site: "DC-01", qty: 40, avg_weekly_demand: 80, target_coverage_weeks: 3 },
  { item: "", warehouse: "DC-02", available_stock: -20, weekly_sales: 50, target_cov: 4 },
  { item: "B456", warehouse: "DC-02", available_stock: 900, weekly_sales: 0, target_cov: 4 },
  { item: "C789", warehouse: "dc02", available_stock: "1,200", weekly_sales: "300 units/week", target_cov: "four" },
];

const engine = new MappingEngine(new OfflineMappingInferer());

async function applySample() {
  const proposal = await engine.proposeMapping(SAMPLE);
  return engine.applyMapping(SAMPLE, proposal);
}

describe("MappingEngine.applyMapping", () => {
  it("produces clean canonical values for a well-formed row", async () => {
    const result = await applySample();
    expect(result.rows[0]!.record).toEqual({
      sku: "A123",
      location: "DC-01",
      quantityOnHand: 120,
      weeklyDemand: 80,
      targetCoverageWeeks: 3,
    });
  });

  it("flags an empty SKU as missing_value and does not invent it", async () => {
    const result = await applySample();
    const row = result.rows[2]!;
    expect(row.record.sku).toBeUndefined();
    expect(row.diagnostics.some((d) => d.code === "missing_value" && d.targetField === "sku")).toBe(true);
  });

  it("rejects negative stock rather than keeping it", async () => {
    const result = await applySample();
    const row = result.rows[2]!;
    expect(row.record.quantityOnHand).toBeUndefined();
    expect(row.diagnostics.some((d) => d.code === "negative_value")).toBe(true);
  });

  it("flags the ambiguous 'four' as parse_failed but still maps the rest of the row", async () => {
    const result = await applySample();
    const row = result.rows[4]!;
    expect(row.record.quantityOnHand).toBe(1200);
    expect(row.record.targetCoverageWeeks).toBeUndefined();
    expect(row.diagnostics.some((d) => d.code === "parse_failed" && d.targetField === "targetCoverageWeeks")).toBe(true);
  });

  it("records normalization as an info diagnostic (dc02 -> DC-02)", async () => {
    const result = await applySample();
    const row = result.rows[4]!;
    expect(row.record.location).toBe("DC-02");
    expect(row.diagnostics.some((d) => d.code === "auto_normalized" && d.targetField === "location")).toBe(true);
  });

  it("keeps the priority source on conflict and flags it as a warning", () => {
    const proposal: MappingProposal = {
      fields: [
        {
          targetField: "sku",
          sources: [
            { sourceColumn: "a", transforms: [{ op: "upper" }] },
            { sourceColumn: "b", transforms: [{ op: "upper" }] },
          ],
          onConflict: "flag",
          confidence: 1,
          explanation: "",
        },
      ],
      unmappedColumns: [],
      sampleRowCount: 1,
    };
    const result = engine.applyMapping([{ a: "x", b: "y" }], proposal);
    expect(result.rows[0]!.record.sku).toBe("X"); // priority source `a` wins
    const conflict = result.rows[0]!.diagnostics.find((d) => d.code === "source_conflict");
    expect(conflict?.severity).toBe("warning");
  });

  it("quarantines a conflicted field when configured to", () => {
    const proposal: MappingProposal = {
      fields: [
        {
          targetField: "sku",
          sources: [
            { sourceColumn: "a", transforms: [{ op: "upper" }] },
            { sourceColumn: "b", transforms: [{ op: "upper" }] },
          ],
          onConflict: "quarantine",
          confidence: 1,
          explanation: "",
        },
      ],
      unmappedColumns: [],
      sampleRowCount: 1,
    };
    const result = engine.applyMapping([{ a: "x", b: "y" }], proposal);
    expect(result.rows[0]!.record.sku).toBeUndefined();
    expect(result.rows[0]!.diagnostics.find((d) => d.code === "source_conflict")?.severity).toBe("error");
  });

  it("counts severities in the summary", async () => {
    const result = await applySample();
    expect(result.summary.errors).toBeGreaterThanOrEqual(2); // empty SKU + negative stock + 'four'
    expect(result.diagnostics.length).toBe(
      result.summary.errors + result.summary.warnings + result.summary.infos,
    );
  });
});

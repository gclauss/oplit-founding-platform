import type {
  FieldMapping,
  FieldSource,
  MappingProposal,
  RawRow,
} from "@/core/aggregates/data_quality/public/entities/Mapping";
import type { MappingInferer } from "@/core/aggregates/data_quality/public/port/MappingInferer";
import type { CanonicalFieldName } from "@/core/domains/stock/public/entities/StockPosition";
import { buildMappingPrompt, collectColumns } from "./buildMappingPrompt";

/**
 * Offline mock of the AI inference layer.
 *
 * Instead of a generic fuzzy engine, this adapter returns the mapping that Claude would
 * propose for the exercise dataset — a curated, correct answer authored once. The app
 * therefore works offline "only" for this dataset, which is a deliberate tradeoff: the
 * {@link MappingInferer} port stays generic, so a real LLM is a one-file swap.
 *
 * The output is a fully **executable** config: explicit transform pipelines + priority-ordered
 * sources. Applying it (see `MappingEngine.applyMapping`) needs no AI.
 *
 * The canned answer is adapted to the input: sources whose column is absent are dropped, fields
 * with no surviving source are omitted, and `unmappedColumns` is recomputed.
 */
export class OfflineMappingInferer implements MappingInferer {
  async inferMapping(rawRows: RawRow[]): Promise<MappingProposal> {
    void buildMappingPrompt(rawRows); // built for the demo / future real-model swap

    const presentColumns = collectColumns(rawRows);
    const presentSet = new Set(presentColumns);
    const usedColumns = new Set<string>();

    const fields: FieldMapping[] = [];
    for (const candidate of CANNED_FIELDS) {
      const sources = candidate.sources.filter((s) => presentSet.has(s.sourceColumn));
      if (sources.length === 0) continue;
      for (const s of sources) usedColumns.add(s.sourceColumn);
      fields.push({ ...candidate, sources });
    }

    return {
      fields,
      unmappedColumns: presentColumns.filter((c) => !usedColumns.has(c)),
      sampleRowCount: rawRows.length,
    };
  }
}

// --- The curated "AI answer" for the exercise dataset, as executable pipelines. ---

const sku = (column: string): FieldSource => ({
  sourceColumn: column,
  transforms: [{ op: "trim" }, { op: "upper" }, { op: "stripChars", chars: "-_ " }],
});

const location = (column: string): FieldSource => ({
  sourceColumn: column,
  transforms: [
    { op: "trim" },
    { op: "upper" },
    { op: "regexReplace", pattern: "[_ ]", replacement: "-", flags: "g" },
    // insert a dash between a letter run and a digit run: "DC02" -> "DC-02"
    { op: "regexReplace", pattern: "([A-Z])(\\d)", replacement: "$1-$2", flags: "g" },
  ],
});

const quantity = (column: string): FieldSource => ({
  sourceColumn: column,
  transforms: [
    { op: "extractNumber", thousandSeparator: ",", decimalSeparator: "." },
    { op: "rejectNegative" },
  ],
});

const count = (column: string): FieldSource => ({
  sourceColumn: column,
  transforms: [{ op: "extractNumber", thousandSeparator: null, decimalSeparator: "." }],
});

type CannedField = Omit<FieldMapping, "sources"> & { sources: FieldSource[]; targetField: CanonicalFieldName };

const CANNED_FIELDS: readonly CannedField[] = [
  {
    targetField: "sku",
    sources: [sku("item"), sku("sku_code")],
    onConflict: "flag",
    confidence: 0.92,
    explanation:
      'Both `item` and `sku_code` carry the article identifier. Trim, uppercase, and strip ' +
      'separators ("A-123" → "A123"). `item` takes priority. An empty SKU cannot be invented ' +
      "and surfaces as a missing-value diagnostic.",
  },
  {
    targetField: "location",
    sources: [location("warehouse"), location("site")],
    onConflict: "flag",
    confidence: 0.9,
    explanation:
      "`warehouse` and `site` both identify the location. Uppercase, turn separators into `-`, " +
      'and insert a dash between letters and digits so "DC_01" and "dc02" become "DC-01" and ' +
      '"DC-02".',
  },
  {
    targetField: "quantityOnHand",
    sources: [quantity("available_stock"), quantity("qty")],
    onConflict: "flag",
    confidence: 0.88,
    explanation:
      'From `available_stock` or `qty`. Extract the number (strip units and the "," thousands ' +
      "separator: \"120 units\" → 120, \"1,200\" → 1200), then reject negatives — `-20` is not a " +
      "valid quantity and is flagged rather than kept.",
  },
  {
    targetField: "weeklyDemand",
    sources: [count("weekly_sales"), count("avg_weekly_demand")],
    onConflict: "flag",
    confidence: 0.85,
    explanation:
      'From `weekly_sales` or `avg_weekly_demand`. Extract the number ("300 units/week" → 300). ' +
      "A demand of 0 parses fine here; whether it is suspicious is a business-validation concern.",
  },
  {
    targetField: "targetCoverageWeeks",
    sources: [count("target_cov"), count("target_coverage_weeks")],
    onConflict: "flag",
    confidence: 0.6,
    explanation:
      'Target coverage in weeks. "3w" → 3 by reading the leading number. The spelled-out "four" ' +
      "has no digit, so it fails parsing and is flagged for review — a `wordToNumber` transform " +
      "could be added explicitly if the client confirms the convention. Lower confidence reflects " +
      "this ambiguity.",
  },
];

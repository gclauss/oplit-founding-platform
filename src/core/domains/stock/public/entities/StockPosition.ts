/**
 * The canonical Oplit model. This is the STANDARDIZED target every client dataset is
 * mapped onto. It is the single source of truth for the shape of a stock position and
 * must never carry client-specific column names or parsing concerns.
 */
export type StockPosition = {
  /** Unique ID for an item in the factory. */
  sku: string;
  /** Warehouse / site identifier. */
  location: string;
  /** Units currently available. */
  quantityOnHand: number;
  /** Average demand per week. */
  weeklyDemand: number;
  /** Desired stock coverage, expressed in weeks. */
  targetCoverageWeeks: number;
};

export type CanonicalFieldName = keyof StockPosition;

export type CanonicalFieldType = "string" | "number";

export type CanonicalFieldSpec = {
  name: CanonicalFieldName;
  type: CanonicalFieldType;
  /** Human description — also fed to the AI prompt so the model knows the target concept. */
  description: string;
};

/**
 * Ordered specification of the canonical fields. Drives the AI prompt and the review UI.
 * Order is the order fields are presented to the FDE.
 */
export const CANONICAL_FIELDS: readonly CanonicalFieldSpec[] = [
  {
    name: "sku",
    type: "string",
    description: "Unique identifier of the item (article / product reference).",
  },
  {
    name: "location",
    type: "string",
    description: "Warehouse, site or distribution center where the stock is held.",
  },
  {
    name: "quantityOnHand",
    type: "number",
    description: "Number of units physically available at the location.",
  },
  {
    name: "weeklyDemand",
    type: "number",
    description: "Average number of units consumed/sold per week.",
  },
  {
    name: "targetCoverageWeeks",
    type: "number",
    description: "Target stock coverage expressed as a number of weeks.",
  },
] as const;

export const CANONICAL_FIELD_NAMES: readonly CanonicalFieldName[] = CANONICAL_FIELDS.map(
  (f) => f.name,
);

/**
 * The intentionally-imperfect raw client dataset from the exercise brief, ready to paste
 * into the workbench textarea via "Load sample".
 */
export const SAMPLE_RAW_DATA = JSON.stringify(
  [
    {
      item: "A-123",
      warehouse: "DC_01",
      available_stock: "120 units",
      weekly_sales: "80",
      target_cov: "3w",
    },
    {
      sku_code: "A123",
      site: "DC-01",
      qty: 40,
      avg_weekly_demand: 80,
      target_coverage_weeks: 3,
    },
    {
      item: "",
      warehouse: "DC-02",
      available_stock: -20,
      weekly_sales: 50,
      target_cov: 4,
    },
    {
      item: "B456",
      warehouse: "DC-02",
      available_stock: 900,
      weekly_sales: 0,
      target_cov: 4,
    },
    {
      item: "C789",
      warehouse: "dc02",
      available_stock: "1,200",
      weekly_sales: "300 units/week",
      target_cov: "four",
    },
  ],
  null,
  2,
);

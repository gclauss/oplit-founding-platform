import { describe, expect, it } from "vitest";
import { parseRawInput } from "@/app/data-quality/parseRawInput";

describe("parseRawInput", () => {
  it("parses strict JSON", () => {
    const result = parseRawInput('[{ "item": "A-123" }]');
    expect(result).toEqual({ ok: true, rows: [{ item: "A-123" }] });
  });

  it("tolerates JS-style object literals with unquoted keys", () => {
    const input = `[
      { item: "A-123", warehouse: "DC_01" },
      { sku_code: "A123", qty: 40 },
    ]`;
    const result = parseRawInput(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.rows).toEqual([
        { item: "A-123", warehouse: "DC_01" },
        { sku_code: "A123", qty: 40 },
      ]);
    }
  });

  it("tolerates single quotes and trailing commas", () => {
    const result = parseRawInput("[{ 'item': 'B456', }]");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.rows).toEqual([{ item: "B456" }]);
  });

  it("rejects a non-array", () => {
    const result = parseRawInput('{ "item": "A-123" }');
    expect(result.ok).toBe(false);
  });

  it("rejects unreadable input", () => {
    const result = parseRawInput("not data at all <<<");
    expect(result.ok).toBe(false);
  });
});

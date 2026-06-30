import { describe, expect, it } from "vitest";
import { applyTransforms } from "@/core/domains/transforms/public/engines/TransformExecutor";
import type { Transform } from "@/core/domains/transforms/public/entities/Transform";

function ok(input: unknown, transforms: Transform[]) {
  const out = applyTransforms(input, transforms);
  if (!out.ok) throw new Error(`expected success, got: ${out.reason}`);
  return out.value;
}

describe("applyTransforms", () => {
  it("normalizes a SKU (trim + upper + stripChars)", () => {
    const pipe: Transform[] = [{ op: "trim" }, { op: "upper" }, { op: "stripChars", chars: "-_ " }];
    expect(ok("A-123", pipe)).toBe("A123");
    expect(ok("a 123", pipe)).toBe("A123");
  });

  it("normalizes a location, inserting a dash between letters and digits", () => {
    const pipe: Transform[] = [
      { op: "upper" },
      { op: "regexReplace", pattern: "[_ ]", replacement: "-", flags: "g" },
      { op: "regexReplace", pattern: "([A-Z])(\\d)", replacement: "$1-$2", flags: "g" },
    ];
    expect(ok("DC_01", pipe)).toBe("DC-01");
    expect(ok("dc02", pipe)).toBe("DC-02");
    expect(ok("DC-02", pipe)).toBe("DC-02");
  });

  it("extracts numbers out of noisy strings", () => {
    const withThousands: Transform[] = [{ op: "extractNumber", thousandSeparator: ",", decimalSeparator: "." }];
    const plain: Transform[] = [{ op: "extractNumber", thousandSeparator: null, decimalSeparator: "." }];
    expect(ok("120 units", withThousands)).toBe(120);
    expect(ok("1,200", withThousands)).toBe(1200);
    expect(ok("300 units/week", plain)).toBe(300);
    expect(ok("3w", plain)).toBe(3);
    expect(ok(40, plain)).toBe(40);
  });

  it("fails to extract a number from a spelled-out word", () => {
    const out = applyTransforms("four", [{ op: "extractNumber", thousandSeparator: null, decimalSeparator: "." }]);
    expect(out.ok).toBe(false);
  });

  it("supports an explicit wordToNumber dictionary when configured", () => {
    expect(ok("four", [{ op: "wordToNumber", dictionary: { four: 4 } }])).toBe(4);
    expect(applyTransforms("four", [{ op: "wordToNumber", dictionary: {} }]).ok).toBe(false);
  });

  it("rejects negative numbers", () => {
    const pipe: Transform[] = [
      { op: "extractNumber", thousandSeparator: ",", decimalSeparator: "." },
      { op: "rejectNegative" },
    ];
    expect(ok("900", pipe)).toBe(900);
    const out = applyTransforms(-20, pipe);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.reason).toContain("negative");
  });
});

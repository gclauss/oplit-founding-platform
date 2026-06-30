import type { Transform } from "../entities/Transform";

export type TransformOutcome =
  | { ok: true; value: string | number }
  | { ok: false; reason: string };

/**
 * Apply an ordered pipeline of transforms to a raw value. Pure and deterministic — no AI,
 * no I/O. Returns the cleaned value or the first step that failed (with a reason), so the
 * mapper can turn failures into diagnostics.
 */
export function applyTransforms(input: unknown, transforms: Transform[]): TransformOutcome {
  let value: string | number;
  if (typeof input === "string") value = input;
  else if (typeof input === "number") value = input;
  else if (typeof input === "boolean") value = String(input);
  else return { ok: false, reason: `unsupported value type: ${input === null ? "null" : typeof input}` };

  for (const t of transforms) {
    const out = applyOne(value, t);
    if (!out.ok) return out;
    value = out.value;
  }
  return { ok: true, value };
}

const toStr = (v: string | number): string => (typeof v === "string" ? v : String(v));

function applyOne(value: string | number, t: Transform): TransformOutcome {
  switch (t.op) {
    case "trim":
      return { ok: true, value: toStr(value).trim() };
    case "upper":
      return { ok: true, value: toStr(value).toUpperCase() };
    case "lower":
      return { ok: true, value: toStr(value).toLowerCase() };
    case "stripChars": {
      const drop = new Set([...t.chars]);
      return { ok: true, value: [...toStr(value)].filter((c) => !drop.has(c)).join("") };
    }
    case "replace": {
      const s = toStr(value);
      return { ok: true, value: t.all ? s.split(t.from).join(t.to) : s.replace(t.from, t.to) };
    }
    case "regexReplace": {
      let re: RegExp;
      try {
        re = new RegExp(t.pattern, t.flags);
      } catch {
        return { ok: false, reason: `invalid regex /${t.pattern}/${t.flags}` };
      }
      return { ok: true, value: toStr(value).replace(re, t.replacement) };
    }
    case "extractNumber": {
      let s = toStr(value);
      if (t.thousandSeparator) s = s.split(t.thousandSeparator).join("");
      if (t.decimalSeparator && t.decimalSeparator !== ".") s = s.split(t.decimalSeparator).join(".");
      const m = s.match(/-?\d+(\.\d+)?/);
      if (!m) return { ok: false, reason: `no number found in "${toStr(value)}"` };
      return { ok: true, value: parseFloat(m[0]) };
    }
    case "rejectNegative": {
      const n = typeof value === "number" ? value : Number(value);
      if (Number.isNaN(n)) return { ok: false, reason: "rejectNegative expects a number" };
      if (n < 0) return { ok: false, reason: `negative value ${n}` };
      return { ok: true, value: n };
    }
    case "wordToNumber": {
      const key = toStr(value).trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(t.dictionary, key)) {
        return { ok: true, value: t.dictionary[key]! };
      }
      return { ok: false, reason: `"${toStr(value)}" is not a known number word` };
    }
  }
}

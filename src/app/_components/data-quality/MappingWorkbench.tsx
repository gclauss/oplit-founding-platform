"use client";

import { useMemo, useState, useTransition } from "react";
import type {
  FieldMapping,
  MappingProposal,
} from "@/core/aggregates/data_quality/public/entities/Mapping";
import type {
  MappingDiagnostic,
  MappingResult,
  Severity,
} from "@/core/aggregates/data_quality/public/entities/MappingDiagnostic";
import {
  TRANSFORM_META,
  describeTransform,
  type Transform,
  type TransformOp,
} from "@/core/domains/transforms/public/entities/Transform";
import { CANONICAL_FIELD_NAMES } from "@/core/domains/stock/public/entities/StockPosition";
import { applyMappingAction, proposeMappingAction } from "@/app/data-quality/actions";
import { Badge, confidenceTone } from "@/app/_components/generic/Badge";
import { SAMPLE_RAW_DATA } from "./sampleData";

const ALL_OPS = Object.keys(TRANSFORM_META) as TransformOp[];

const SEVERITY_TONE: Record<Severity, "red" | "amber" | "green"> = {
  error: "red",
  warning: "amber",
  info: "green",
};
const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

export function MappingWorkbench() {
  const [rawText, setRawText] = useState("");
  const [proposal, setProposal] = useState<MappingProposal | null>(null);
  const [result, setResult] = useState<MappingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function propose() {
    setError(null);
    setResult(null);
    startTransition(async () => {
      const res = await proposeMappingAction(rawText);
      if (res.ok) {
        setProposal(res.proposal);
        setExpanded(null);
      } else {
        setProposal(null);
        setError(res.error);
      }
    });
  }

  function apply() {
    if (!proposal) return;
    setError(null);
    startTransition(async () => {
      const res = await applyMappingAction(rawText, proposal);
      if (res.ok) setResult(res.result);
      else setError(res.error);
    });
  }

  function patchField(targetField: string, update: (f: FieldMapping) => FieldMapping) {
    setProposal((prev) =>
      !prev
        ? prev
        : { ...prev, fields: prev.fields.map((f) => (f.targetField === targetField ? update(f) : f)) },
    );
    setResult(null); // edits invalidate the previous applied result
  }

  return (
    <>
      <section>
        <h2>1 · Paste raw client data</h2>
        <p className="muted">
          A list of row objects — strict JSON or relaxed JS-style (unquoted keys, single quotes,
          trailing commas are tolerated). Columns may differ from row to row.
        </p>
        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder='[{ "item": "A-123", "warehouse": "DC_01", ... }]'
          spellCheck={false}
        />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="primary" onClick={propose} disabled={isPending}>
            {isPending ? "Working…" : "Propose mapping"}
          </button>
          <button onClick={() => setRawText(SAMPLE_RAW_DATA)} disabled={isPending}>
            Load sample
          </button>
          <button
            onClick={() => {
              setRawText("");
              setProposal(null);
              setResult(null);
              setError(null);
            }}
            disabled={isPending}
          >
            Clear
          </button>
        </div>
        {error && <p className="error">⚠ {error}</p>}
      </section>

      {proposal && (
        <section>
          <h2>2 · Mapping config (explicit, editable, deterministic)</h2>
          <p className="muted">
            Each field is fed by one or more sources, ordered by priority. Each source is a pure
            transform pipeline — applied with code/regex, no AI. Click a field to edit.
          </p>

          {proposal.fields.map((field) => (
            <FieldCard
              key={field.targetField}
              field={field}
              open={expanded === field.targetField}
              onToggle={() => setExpanded(expanded === field.targetField ? null : field.targetField)}
              onChange={(update) => patchField(field.targetField, update)}
            />
          ))}

          {proposal.unmappedColumns.length > 0 && (
            <div className="panel">
              <strong>Unmapped columns:</strong>{" "}
              {proposal.unmappedColumns.map((c) => (
                <code key={c} style={{ marginRight: 6 }}>
                  {c}
                </code>
              ))}
            </div>
          )}

          <div className="row" style={{ marginTop: 12 }}>
            <button className="primary" onClick={apply} disabled={isPending}>
              {isPending ? "Working…" : "Apply mapping"}
            </button>
            <span className="muted">Runs the config over every row deterministically.</span>
          </div>
        </section>
      )}

      {result && <ResultView result={result} />}
    </>
  );
}

function FieldCard({
  field,
  open,
  onToggle,
  onChange,
}: {
  field: FieldMapping;
  open: boolean;
  onToggle: () => void;
  onChange: (update: (f: FieldMapping) => FieldMapping) => void;
}) {
  function moveSource(index: number, dir: -1 | 1) {
    onChange((f) => {
      const sources = [...f.sources];
      const j = index + dir;
      if (j < 0 || j >= sources.length) return f;
      [sources[index], sources[j]] = [sources[j]!, sources[index]!];
      return { ...f, sources };
    });
  }
  function patchSource(index: number, transforms: Transform[]) {
    onChange((f) => ({
      ...f,
      sources: f.sources.map((s, i) => (i === index ? { ...s, transforms } : s)),
    }));
  }

  return (
    <div className="field-card">
      <div className="field-head" onClick={onToggle}>
        <span className="field-title">{field.targetField}</span>
        <span className="row">
          {field.sources.map((s, i) => (
            <Badge key={i} tone="rule">
              {i + 1}·{s.sourceColumn}
            </Badge>
          ))}
          <Badge tone={confidenceTone(field.confidence)}>{Math.round(field.confidence * 100)}%</Badge>
          <span className="muted">{open ? "▲" : "▼"}</span>
        </span>
      </div>

      {open && (
        <div style={{ marginTop: 10 }}>
          {field.sources.map((source, i) => (
            <div key={i} className="panel" style={{ marginTop: 8 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span>
                  <Badge tone="rule">priority {i + 1}</Badge> <code>{source.sourceColumn}</code>
                </span>
                <span className="row">
                  <button onClick={() => moveSource(i, -1)} disabled={i === 0}>
                    ↑
                  </button>
                  <button onClick={() => moveSource(i, 1)} disabled={i === field.sources.length - 1}>
                    ↓
                  </button>
                </span>
              </div>
              <PipelineEditor
                transforms={source.transforms}
                onChange={(transforms) => patchSource(i, transforms)}
              />
            </div>
          ))}
          <p className="explanation">
            <strong>Why:</strong> {field.explanation}
          </p>
        </div>
      )}
    </div>
  );
}

function PipelineEditor({
  transforms,
  onChange,
}: {
  transforms: Transform[];
  onChange: (t: Transform[]) => void;
}) {
  const [addOp, setAddOp] = useState<TransformOp>("upper");

  const update = (i: number, t: Transform) => onChange(transforms.map((x, j) => (j === i ? t : x)));
  const remove = (i: number) => onChange(transforms.filter((_, j) => j !== i));
  const add = () => onChange([...transforms, defaultTransform(addOp)]);

  return (
    <div style={{ marginTop: 8 }}>
      {transforms.map((t, i) => (
        <div key={i} className="source-row">
          <Badge tone="rule">{describeTransform(t)}</Badge>
          <TransformParams transform={t} onChange={(nt) => update(i, nt)} />
          {!TRANSFORM_META[t.op].safe && <Badge tone="amber">review</Badge>}
          <button onClick={() => remove(i)}>×</button>
        </div>
      ))}
      <div className="source-row">
        <span className="muted">add</span>
        <select value={addOp} onChange={(e) => setAddOp(e.target.value as TransformOp)}>
          {ALL_OPS.map((op) => (
            <option key={op} value={op}>
              {TRANSFORM_META[op].label}
            </option>
          ))}
        </select>
        <button onClick={add}>+</button>
      </div>
    </div>
  );
}

function TransformParams({
  transform,
  onChange,
}: {
  transform: Transform;
  onChange: (t: Transform) => void;
}) {
  switch (transform.op) {
    case "stripChars":
      return (
        <input
          value={transform.chars}
          onChange={(e) => onChange({ ...transform, chars: e.target.value })}
          style={{ width: 90 }}
        />
      );
    case "regexReplace":
      return (
        <>
          <input
            value={transform.pattern}
            placeholder="pattern"
            onChange={(e) => onChange({ ...transform, pattern: e.target.value })}
            style={{ width: 130 }}
          />
          <input
            value={transform.replacement}
            placeholder="replacement"
            onChange={(e) => onChange({ ...transform, replacement: e.target.value })}
            style={{ width: 90 }}
          />
        </>
      );
    case "replace":
      return (
        <>
          <input
            value={transform.from}
            placeholder="from"
            onChange={(e) => onChange({ ...transform, from: e.target.value })}
            style={{ width: 70 }}
          />
          <input
            value={transform.to}
            placeholder="to"
            onChange={(e) => onChange({ ...transform, to: e.target.value })}
            style={{ width: 70 }}
          />
        </>
      );
    case "extractNumber":
      return (
        <input
          value={transform.thousandSeparator ?? ""}
          placeholder="thousands sep"
          onChange={(e) =>
            onChange({ ...transform, thousandSeparator: e.target.value === "" ? null : e.target.value })
          }
          style={{ width: 90 }}
        />
      );
    default:
      return null;
  }
}

function ResultView({ result }: { result: MappingResult }) {
  const sortedDiagnostics = useMemo(
    () => [...result.diagnostics].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]),
    [result],
  );

  return (
    <section>
      <h2>3 · Applied result (deterministic — no AI)</h2>
      <div className="row">
        <Badge tone="red">{result.summary.errors} errors</Badge>
        <Badge tone="amber">{result.summary.warnings} warnings</Badge>
        <Badge tone="green">{result.summary.infos} normalized</Badge>
      </div>

      <h3 style={{ fontSize: 13, marginTop: 16 }}>Transformed records</h3>
      <div className="panel" style={{ overflowX: "auto" }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              {CANONICAL_FIELD_NAMES.map((f) => (
                <th key={f}>{f}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.index}>
                <td>{row.index}</td>
                {CANONICAL_FIELD_NAMES.map((f) => {
                  const v = row.record[f];
                  return (
                    <td key={f} className={v === undefined ? "missing" : undefined}>
                      {v === undefined ? "—" : String(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 style={{ fontSize: 13, marginTop: 16 }}>Diagnostics log</h3>
      {sortedDiagnostics.length === 0 ? (
        <p className="muted">No diagnostics — every value mapped cleanly.</p>
      ) : (
        <div className="panel">
          {sortedDiagnostics.map((d, i) => (
            <DiagnosticRow key={i} d={d} />
          ))}
        </div>
      )}
    </section>
  );
}

function DiagnosticRow({ d }: { d: MappingDiagnostic }) {
  return (
    <div className="source-row">
      <Badge tone={SEVERITY_TONE[d.severity]}>{d.severity}</Badge>
      <Badge tone="rule">{d.code}</Badge>
      <span className="muted">row {d.rowIndex}</span>
      {d.targetField && <code>{d.targetField}</code>}
      <span>{d.message}</span>
    </div>
  );
}

function defaultTransform(op: TransformOp): Transform {
  switch (op) {
    case "stripChars":
      return { op, chars: "-_ " };
    case "replace":
      return { op, from: "", to: "", all: true };
    case "regexReplace":
      return { op, pattern: "", replacement: "", flags: "g" };
    case "extractNumber":
      return { op, thousandSeparator: null, decimalSeparator: "." };
    case "wordToNumber":
      return { op, dictionary: {} };
    default:
      return { op } as Transform;
  }
}

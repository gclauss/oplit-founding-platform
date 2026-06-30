"use server";

import { buildMappingEngine } from "@/core/engine_builders/aggregates/data_quality_engine_builder";
import type { MappingProposal } from "@/core/aggregates/data_quality/public/entities/Mapping";
import type { MappingResult } from "@/core/aggregates/data_quality/public/entities/MappingDiagnostic";
import { parseRawInput } from "./parseRawInput";

export type ProposeMappingResult =
  | { ok: true; proposal: MappingProposal }
  | { ok: false; error: string };

export type ApplyMappingResult =
  | { ok: true; result: MappingResult }
  | { ok: false; error: string };

/**
 * Server Action: parse the pasted raw input (tolerant: JSON or JS-style objects), then ask
 * the inference layer for a mapping proposal.
 */
export async function proposeMappingAction(rawText: string): Promise<ProposeMappingResult> {
  const parsed = parseRawInput(rawText);
  if (!parsed.ok) return parsed;

  const engine = buildMappingEngine();
  const proposal = await engine.proposeMapping(parsed.rows);
  return { ok: true, proposal };
}

/**
 * Server Action: apply a (possibly human-edited) mapping config to the raw rows. Fully
 * deterministic — no AI — so the same call scales to millions of rows.
 */
export async function applyMappingAction(
  rawText: string,
  proposal: MappingProposal,
): Promise<ApplyMappingResult> {
  const parsed = parseRawInput(rawText);
  if (!parsed.ok) return parsed;

  const engine = buildMappingEngine();
  const result = engine.applyMapping(parsed.rows, proposal);
  return { ok: true, result };
}

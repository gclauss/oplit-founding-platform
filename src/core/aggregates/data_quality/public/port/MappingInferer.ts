import type { MappingProposal, RawRow } from "../entities/Mapping";

/**
 * Port for the AI-assisted inference layer. Given raw client rows, it proposes how the
 * heterogeneous columns map onto the canonical {@link StockPosition} model.
 *
 * This is the ONLY place AI is allowed to intervene. The contract is async to mirror a
 * real LLM call; the offline adapter resolves immediately. Swapping in a real model means
 * replacing the adapter under `infrastructure/inference/`, nothing else.
 */
export interface MappingInferer {
  inferMapping(rawRows: RawRow[]): Promise<MappingProposal>;
}

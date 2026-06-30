import { MappingEngine } from "@/core/aggregates/data_quality/public/engines/MappingEngine";
import { OfflineMappingInferer } from "@/core/infrastructure/inference/OfflineMappingInferer";

/**
 * Composition root for the data_quality aggregate. Picks the concrete inference adapter
 * and injects it into the engine. No business logic here — DI assembly only.
 *
 * To use a real LLM, swap `OfflineMappingInferer` for another `MappingInferer` adapter.
 */
export function buildMappingEngine(): MappingEngine {
  return new MappingEngine(new OfflineMappingInferer());
}

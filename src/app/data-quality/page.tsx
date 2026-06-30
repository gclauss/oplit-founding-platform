import { MappingWorkbench } from "@/app/_components/data-quality/MappingWorkbench";

export default function DataQualityPage() {
  return (
    <>
      <h1>Copilot Data Quality Workbench</h1>
      <p className="muted">
        Paste raw client data, let the AI-assisted layer propose a mapping to the canonical Oplit{" "}
        <code>StockPosition</code> model, then review and adjust it.
      </p>
      <MappingWorkbench />
    </>
  );
}

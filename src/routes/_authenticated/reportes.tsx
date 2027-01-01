import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/pending-module";
export const Route = createFileRoute("/_authenticated/reportes")({
  head: () => ({
    meta: [
      { title: "Reportes · AlFaro Mayorista" },
      { name: "description", content: "Ventas, costo de mercancía vendida, gastos y ganancias." },
      { property: "og:title", content: "Reportes · AlFaro Mayorista" },
      { property: "og:description", content: "Informes por período y producto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <PendingModule
      title="Reportes"
      description="Resumen de ventas, costo de ventas, gastos y ganancia neta."
    />
  ),
});

import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/pending-module";
export const Route = createFileRoute("/_authenticated/gastos")({
  head: () => ({
    meta: [
      { title: "Gastos · AlFaro Mayorista" },
      { name: "description", content: "Gastos operativos vinculados a caja." },
      { property: "og:title", content: "Gastos · AlFaro Mayorista" },
      { property: "og:description", content: "Registro de gastos operativos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <PendingModule title="Gastos" description="Gastos operativos y su salida de caja." />
  ),
});

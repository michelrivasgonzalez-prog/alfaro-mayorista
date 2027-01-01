import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/pending-module";
export const Route = createFileRoute("/_authenticated/caja")({
  head: () => ({
    meta: [
      { title: "Caja · AlFaro Mayorista" },
      { name: "description", content: "Saldos CUP y USD, movimientos y arqueos." },
      { property: "og:title", content: "Caja · AlFaro Mayorista" },
      { property: "og:description", content: "Control de efectivo por moneda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <PendingModule
      title="Caja"
      description="Efectivo físico CUP/USD, movimientos, arqueos y cierres."
    />
  ),
});

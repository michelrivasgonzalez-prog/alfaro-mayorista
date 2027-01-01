import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/pending-module";

interface SaleSearch {
  nueva?: boolean;
}
export const Route = createFileRoute("/_authenticated/ventas")({
  validateSearch: (search): SaleSearch =>
    search["nueva"] === true || search["nueva"] === "1" ? { nueva: true } : {},
  head: () => ({
    meta: [
      { title: "Ventas · AlFaro Mayorista" },
      { name: "description", content: "Ventas mayoristas y al detalle con control de cobros." },
      { property: "og:title", content: "Ventas · AlFaro Mayorista" },
      { property: "og:description", content: "Ventas, cobros y cuentas por cobrar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <PendingModule
      title="Ventas"
      description="Ventas mayoristas y al detalle, cobros y cuentas por cobrar."
    />
  ),
});

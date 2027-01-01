import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/pending-module";

interface OrderSearch {
  nuevo?: boolean;
}
export const Route = createFileRoute("/_authenticated/pedidos")({
  validateSearch: (search): OrderSearch =>
    search["nuevo"] === true || search["nuevo"] === "1" ? { nuevo: true } : {},
  head: () => ({
    meta: [
      { title: "Pedidos · AlFaro Mayorista" },
      {
        name: "description",
        content: "Pedidos pendientes, entregas parciales y conversión a ventas.",
      },
      { property: "og:title", content: "Pedidos · AlFaro Mayorista" },
      { property: "og:description", content: "Gestión de pedidos sin afectar caja al crearlos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <PendingModule
      title="Pedidos"
      description="Pedidos, entregas parciales y conversión a venta."
    />
  ),
});

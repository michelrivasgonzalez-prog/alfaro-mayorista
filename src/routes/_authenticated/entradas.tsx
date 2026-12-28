import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/pending-module";

interface EntrySearch { nueva?: boolean }
export const Route = createFileRoute("/_authenticated/entradas")({
  validateSearch: (search): EntrySearch => search["nueva"] === true || search["nueva"] === "1" ? { nueva: true } : {},
  head: () => ({ meta: [
    { title: "Entradas · AlFaro Mayorista" },
    { name: "description", content: "Entradas de mercancía y saldos con proveedores." },
    { property: "og:title", content: "Entradas · AlFaro Mayorista" },
    { property: "og:description", content: "Registro de mercancía recibida." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <PendingModule title="Entradas de mercancía" description="Recepción de productos y saldo pendiente con proveedores." />,
});

import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/pending-module";
export const Route = createFileRoute("/_authenticated/configuracion")({
  head: () => ({ meta: [
    { title: "Configuración · AlFaro Mayorista" },
    { name: "description", content: "Tasa USD→CUP, gavetas y datos de demostración." },
    { property: "og:title", content: "Configuración · AlFaro Mayorista" },
    { property: "og:description", content: "Ajustes generales del negocio." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <PendingModule title="Configuración" description="Tasa de cambio, gavetas y control de datos demo." />,
});

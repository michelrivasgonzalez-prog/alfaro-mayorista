/* eslint-disable prettier/prettier -- Preserve the existing compact mobile layout JSX. */
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Pencil, Plus, Power, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, TableShell } from "@/components/common";
import { ProductDialog } from "@/components/product-dialog";
import { formatCUP, formatNumber } from "@/lib/format";
import { getAvailableStock, getReservedQuantity } from "@/lib/business";
import { useBusiness } from "@/lib/store";

interface InventorySearch {
  q?: string;
  categoria?: string;
}

export const Route = createFileRoute("/_authenticated/inventario")({
  validateSearch: (search): InventorySearch => {
    const result: InventorySearch = {};
    if (typeof search["q"] === "string" && search["q"]) result.q = search["q"];
    if (typeof search["categoria"] === "string" && search["categoria"]) {
      result.categoria = search["categoria"];
    }
    return result;
  },
  head: () => ({
    meta: [
      { title: "Inventario · AlFaro Mayorista" },
      { name: "description", content: "Catálogo, presentaciones, equivalencias y stock." },
      { property: "og:title", content: "Inventario · AlFaro Mayorista" },
      { property: "og:description", content: "Control de productos y presentaciones comerciales." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: InventoryPage,
});

function InventoryPage() {
  const { state, actions } = useBusiness();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const categories = [...new Set(state.products.map((product) => product.category))].sort();
  const query = (search.q ?? "").toLowerCase();
  const products = state.products.filter((product) => {
    const matchesQuery = `${product.name} ${product.category} ${product.presentation}`
      .toLowerCase()
      .includes(query);
    const matchesCategory = !search.categoria || product.category === search.categoria;
    return matchesQuery && matchesCategory;
  });

  function updateQuery(value: string) {
    void navigate({
      to: ".",
      replace: true,
      search: (previous) => {
        const next = { ...previous };
        if (value) next.q = value;
        else delete next.q;
        return next;
      },
    });
  }

  function updateCategory(value: string) {
    void navigate({
      to: ".",
      replace: true,
      search: (previous) => {
        const next = { ...previous };
        if (value !== "todas") next.categoria = value;
        else delete next.categoria;
        return next;
      },
    });
  }

  return (
    <div>
      <PageHeader
        title="Inventario y productos"
        description="Stock en presentaciones comerciales, equivalencia base y costo promedio ponderado."
      >
        <ProductDialog>
          <Button>
            <Plus /> Nuevo producto
          </Button>
        </ProductDialog>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search.q ?? ""}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Buscar producto, categoría o presentación…"
            className="bg-card pl-9"
            aria-label="Buscar productos"
          />
        </div>
        <Select value={search.categoria ?? "todas"} onValueChange={updateCategory}>
          <SelectTrigger className="bg-card sm:w-56" aria-label="Filtrar por categoría">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas las categorías</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category} value={category}>
                {category}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {products.length ? (
        <>
        <div className="grid gap-3 md:hidden">
          {products.map((product) => {
            const supplier = state.suppliers.find((item) => item.id === product.supplierId);
            return (
              <article key={product.id} className="rounded-xl border bg-card p-3 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{product.name}</h3>
                    <p className="text-xs text-muted-foreground">{product.category} · {product.presentation}</p>
                  </div>
                  <Badge variant={product.active ? "default" : "secondary"}>
                    {product.active ? "Activo" : "Inactivo"}
                  </Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-2 text-sm">
                  <div><p className="text-xs text-muted-foreground">Existencia física</p><p className="font-semibold">{formatNumber(product.stockPresentations)} {product.presentation}(s)</p><p className="text-xs text-muted-foreground">Reservado: {formatNumber(getReservedQuantity(state, product.id))} · Disponible: {formatNumber(getAvailableStock(state, product.id))}</p></div>
                  <div><p className="text-xs text-muted-foreground">Costo promedio</p><p className="font-semibold">{formatCUP(product.averageCostCUP)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Precio mayorista</p><p className="font-medium">{formatCUP(product.priceWholesaleCUP)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Proveedor</p><p className="truncate font-medium">{supplier?.name ?? "—"}</p></div>
                </div>
                <div className="mt-3 flex gap-2">
                  <ProductDialog product={product}>
                    <Button type="button" size="sm" variant="outline" className="flex-1"><Pencil /> Editar</Button>
                  </ProductDialog>
                  <Button type="button" size="sm" variant="outline" className="flex-1" onClick={() => void actions.setProductActive(product.id, !product.active).then(() => toast.success(product.active ? "Producto desactivado." : "Producto activado.")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "No se pudo cambiar el estado."))}>
                    <Power /> {product.active ? "Desactivar" : "Activar"}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
        <div className="hidden md:block">
        <TableShell>
          <table className="w-full min-w-[1050px] text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Producto</th>
                <th className="px-4 py-3 font-medium">Presentación</th>
                <th className="px-4 py-3 text-right font-medium">Stock</th>
                <th className="px-4 py-3 text-right font-medium">Costo prom.</th>
                <th className="px-4 py-3 text-right font-medium">Mayorista</th>
                <th className="px-4 py-3 text-right font-medium">Detalle</th>
                <th className="px-4 py-3 font-medium">Proveedor</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const supplier = state.suppliers.find((item) => item.id === product.supplierId);
                const available = getAvailableStock(state, product.id);
                const reserved = getReservedQuantity(state, product.id);
                const low = available <= product.minStockPresentations;
                return (
                  <tr key={product.id} className="border-t align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium">{product.name}</p>
                      <p className="text-xs text-muted-foreground">{product.category}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="capitalize">{product.presentation}</p>
                      <p className="text-xs text-muted-foreground">
                        1 = {formatNumber(product.unitsPerPresentation, 3)} {product.baseUnit}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge
                        className={
                          low
                            ? "bg-warning text-warning-foreground"
                            : "bg-success text-success-foreground"
                        }
                      >
                        {formatNumber(available)} disponibles
                      </Badge>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Físico: {formatNumber(product.stockPresentations)} · Reservado: {formatNumber(reserved)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatNumber(product.stockPresentations * product.unitsPerPresentation)} {product.baseUnit}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">{formatCUP(product.averageCostCUP)}</td>
                    <td className="px-4 py-3 text-right">{formatCUP(product.priceWholesaleCUP)}</td>
                    <td className="px-4 py-3 text-right">
                      {product.priceRetailCUP === null ? "—" : formatCUP(product.priceRetailCUP)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{supplier?.name ?? "—"}</td>
                    <td className="px-4 py-3"><div className="flex justify-end gap-1">
                      <ProductDialog product={product}><Button type="button" size="icon-sm" variant="ghost" aria-label="Editar producto"><Pencil /></Button></ProductDialog>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label="Cambiar estado del producto" onClick={() => void actions.setProductActive(product.id, !product.active).then(() => toast.success(product.active ? "Producto desactivado." : "Producto activado.")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "No se pudo cambiar el estado."))}><Power /></Button>
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableShell>
        </div>
        </>
      ) : (
        <EmptyState
          title={state.products.length ? "No hay coincidencias" : "Tu catálogo está vacío"}
          description={
            state.products.length
              ? "Prueba otra búsqueda o cambia el filtro de categoría."
              : "Crea un producto con su presentación comercial y equivalencia base para comenzar."
          }
          action={
            !state.products.length ? (
              <ProductDialog>
                <Button size="sm">
                  <Plus /> Crear producto
                </Button>
              </ProductDialog>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

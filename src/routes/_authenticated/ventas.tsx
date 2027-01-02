/* eslint-disable prettier/prettier -- JSX kept compact; functional checks run in CI. */
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Banknote, HandCoins, Plus, Search, ShoppingCart, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, StatCard, TableShell } from "@/components/common";
import { SaleDialog } from "@/components/sale-dialog";
import { ClientPaymentDialog } from "@/components/payment-dialogs";
import { formatDate, formatMoney, todayISO } from "@/lib/format";
import { useBusiness } from "@/lib/store";
import { getAvailableStock, getReservedQuantity } from "@/lib/business";

export const Route = createFileRoute("/_authenticated/ventas")({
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
  component: SalesPage,
});

function SalesPage() {
  const { state } = useBusiness();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("todas");
  const [currencyFilter, setCurrencyFilter] = useState("todas");
  const sales = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es");
    return [...state.sales]
      .filter((sale) => sale.status === "confirmada")
      .filter((sale) => typeFilter === "todas" || sale.type === typeFilter)
      .filter((sale) => currencyFilter === "todas" || sale.currency === currencyFilter)
      .filter((sale) => !query || sale.clientName.toLocaleLowerCase("es").includes(query) || sale.id.toLocaleLowerCase("es").includes(query) || sale.lines.some((line) => (line.productName ?? state.products.find((product) => product.id === line.productId)?.name ?? line.presentation).toLocaleLowerCase("es").includes(query)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [state.sales, search, typeFilter, currencyFilter]);
  const today = todayISO();
  const todaySales = state.sales.filter((sale) => sale.status === "confirmada" && sale.date.slice(0, 10) === today);
  const cupToday = todaySales.filter((sale) => sale.currency === "CUP").reduce((sum, sale) => sum + sale.total, 0);
  const usdToday = todaySales.filter((sale) => sale.currency === "USD").reduce((sum, sale) => sum + sale.total, 0);
  const outstanding = state.sales.filter((sale) => sale.status === "confirmada" && sale.balance > 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Ventas" description="Registra ventas, controla cobros y consulta el historial por moneda.">
        <Button onClick={() => setOpen(true)}><Plus /> Nueva venta</Button>
      </PageHeader>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard title="Ventas de hoy" value={String(todaySales.length)} description="Operaciones confirmadas" icon={ShoppingCart} />
        <StatCard title="Total hoy · CUP" value={formatMoney(cupToday, "CUP")} icon={TrendingUp} />
        <StatCard title="Total hoy · USD" value={formatMoney(usdToday, "USD")} icon={TrendingUp} />
        <StatCard title="Ventas por cobrar" value={String(outstanding.length)} description="Créditos mayoristas abiertos" icon={Banknote} tone={outstanding.length ? "warning" : "success"} />
      </div>
      <Card className="shadow-xs">
        <CardContent className="grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_180px_150px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar cliente, producto o venta…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger><SelectValue placeholder="Tipo de venta" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todos los tipos</SelectItem>
              <SelectItem value="mayorista">Mayorista</SelectItem>
              <SelectItem value="detalle">Al detalle</SelectItem>
            </SelectContent>
          </Select>
          <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
            <SelectTrigger><SelectValue placeholder="Moneda" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas las monedas</SelectItem>
              <SelectItem value="CUP">CUP</SelectItem>
              <SelectItem value="USD">USD</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>
      {sales.length ? (
        <>
          <div className="grid gap-3 md:hidden">
            {sales.map((sale) => (
              <article key={sale.id} className="rounded-xl border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{sale.clientName}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(sale.date)} · {sale.id.slice(-8)}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{sale.lines.map((line) => `${line.productName ?? state.products.find((product) => product.id === line.productId)?.name ?? "Producto"} × ${line.quantity} ${line.presentation}`).join(" · ")}</p>
                  </div>
                  <Badge variant="outline">{sale.type === "mayorista" ? "Mayorista" : "Detalle"}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-2 text-sm">
                  <div><p className="text-xs text-muted-foreground">Total</p><p className="font-semibold">{formatMoney(sale.total, sale.currency)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Cobrado</p><p className="font-medium">{formatMoney(sale.paidAmount, sale.currency)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Saldo</p><p className={sale.balance > 0 ? "font-semibold text-destructive" : "font-medium"}>{formatMoney(sale.balance, sale.currency)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Artículos</p><p className="font-medium">{sale.lines.length}</p></div>
                </div>
                {sale.balance > 0 && sale.clientId ? (
                  <ClientPaymentDialog clientId={sale.clientId}>
                    <Button size="sm" className="mt-3 w-full">
                      <HandCoins /> Registrar abono
                    </Button>
                  </ClientPaymentDialog>
                ) : null}
              </article>
            ))}
          </div>
          <div className="hidden md:block">
            <TableShell>
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Venta / cliente</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Cobrado</th><th className="px-4 py-3 text-right">Saldo</th><th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((sale) => (
                    <tr key={sale.id} className="border-t">
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(sale.date)}</td>
                      <td className="px-4 py-3"><p className="font-medium">{sale.clientName}</p><p className="text-xs text-muted-foreground">{sale.id.slice(-8)} · {sale.lines.length} artículo(s)</p>
                        <p className="mt-1 text-xs text-muted-foreground">{sale.lines.map((line) => `${line.productName ?? state.products.find((product) => product.id === line.productId)?.name ?? "Producto"} × ${line.quantity} ${line.presentation}`).join(" · ")}</p></td>
                      <td className="px-4 py-3"><Badge variant="outline">{sale.type === "mayorista" ? "Mayorista" : "Detalle"}</Badge></td>
                      <td className="px-4 py-3 text-right font-medium">{formatMoney(sale.total, sale.currency)}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(sale.paidAmount, sale.currency)}</td>
                      <td className={sale.balance > 0 ? "px-4 py-3 text-right font-semibold text-destructive" : "px-4 py-3 text-right"}>{formatMoney(sale.balance, sale.currency)}</td>
                      <td className="px-4 py-3 text-right">{sale.balance > 0 && sale.clientId ? <ClientPaymentDialog clientId={sale.clientId}><Button size="sm" variant="outline"><HandCoins /> Abonar</Button></ClientPaymentDialog> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          </div>
        </>
      ) : (
        <EmptyState title="Todavía no hay ventas" description="Registra la primera operación para comenzar el historial de ventas." action={<Button onClick={() => setOpen(true)}><Plus /> Nueva venta</Button>} />
      )}
      <SaleDialog key={open ? "open" : "closed"} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

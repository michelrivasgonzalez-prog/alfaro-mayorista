import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  ClipboardList,
  Coins,
  PackagePlus,
  ShoppingCart,
  Truck,
  Users,
  WalletCards,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, SectionCard, StatCard, TableShell } from "@/components/common";
import {
  getCashBalance,
  getInventoryValue,
  getLowStockProducts,
  getPayables,
  getReceivables,
} from "@/lib/business";
import { formatCUP, formatDateTime, formatMoney, formatNumber, isToday } from "@/lib/format";
import { useBusiness } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Panel · AlFaro Mayorista" },
      { name: "description", content: "Resumen diario de ventas, inventario, caja y deudas." },
      { property: "og:title", content: "Panel · AlFaro Mayorista" },
      { property: "og:description", content: "Control diario del negocio mayorista." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { state } = useBusiness();
  const salesToday = state.sales.filter(
    (sale) => sale.status === "confirmada" && isToday(sale.date),
  );
  const entriesToday = state.entries.filter(
    (entry) => entry.status === "confirmada" && isToday(entry.date),
  );
  const salesCUP = salesToday
    .filter((sale) => sale.currency === "CUP")
    .reduce((sum, sale) => sum + sale.total, 0);
  const salesUSD = salesToday
    .filter((sale) => sale.currency === "USD")
    .reduce((sum, sale) => sum + sale.total, 0);
  const entriesCUP = entriesToday
    .filter((entry) => entry.currency === "CUP")
    .reduce((sum, entry) => sum + entry.total, 0);
  const entriesUSD = entriesToday
    .filter((entry) => entry.currency === "USD")
    .reduce((sum, entry) => sum + entry.total, 0);
  const payables = getPayables(state);
  const receivables = getReceivables(state);
  const lowStock = getLowStockProducts(state);
  const pendingOrders = state.orders.filter((order) =>
    ["pendiente", "confirmado", "parcial"].includes(order.status),
  );
  const recentSales = [...state.sales]
    .filter((sale) => sale.status === "confirmada")
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  return (
    <div>
      <PageHeader
        title="Panel de control"
        description="Lo esencial de tu operación, con efectivo y obligaciones separados por moneda."
      >
        <Button asChild size="sm" variant="outline" className="bg-card">
          <Link to="/entradas" search={{ nueva: true }}>
            <PackagePlus /> Nueva entrada
          </Link>
        </Button>
        <Button asChild size="sm">
          <Link to="/ventas" search={{ nueva: true }}>
            <ShoppingCart /> Nueva venta
          </Link>
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <StatCard
          title="Ventas de hoy"
          value={formatCUP(salesCUP)}
          description={`${salesToday.length} venta(s) · ${formatMoney(salesUSD, "USD")} en USD`}
          icon={ShoppingCart}
          tone="success"
        />
        <StatCard
          title="Mercancía recibida hoy"
          value={formatCUP(entriesCUP)}
          description={`${entriesToday.length} entrada(s) · ${formatMoney(entriesUSD, "USD")} en USD`}
          icon={PackagePlus}
        />
        <StatCard
          title="Efectivo Caja 1 · CUP"
          value={formatCUP(getCashBalance(state, "CUP"))}
          description="Saldo físico esperado"
          icon={WalletCards}
          tone="accent"
        />
        <StatCard
          title="Efectivo Caja 1 · USD"
          value={formatMoney(getCashBalance(state, "USD"), "USD")}
          description="No se mezcla con CUP"
          icon={Coins}
          tone="accent"
        />
        <StatCard
          title="Saldo a proveedores"
          value={formatCUP(payables.CUP)}
          description={`${formatMoney(payables.USD, "USD")} pendiente en USD`}
          icon={Truck}
          tone="warning"
        />
        <StatCard
          title="Cuentas por cobrar"
          value={formatCUP(receivables.CUP)}
          description={`${formatMoney(receivables.USD, "USD")} pendiente en USD`}
          icon={Users}
          tone="warning"
        />
        <StatCard
          title="Valor del inventario"
          value={formatCUP(getInventoryValue(state))}
          description="Costo promedio ponderado en CUP"
          icon={Boxes}
        />
        <StatCard
          title="Alertas activas"
          value={formatNumber(lowStock.length + pendingOrders.length, 0)}
          description={`${lowStock.length} stock bajo · ${pendingOrders.length} pedidos abiertos`}
          icon={AlertTriangle}
          tone={lowStock.length ? "warning" : "default"}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <SectionCard
          title="Ventas recientes"
          description="Cobrado y pendiente se muestran por separado."
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/ventas">
                Ver todas <ArrowRight />
              </Link>
            </Button>
          }
        >
          {recentSales.length ? (
            <TableShell>
              <table className="w-full min-w-[620px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Cliente</th>
                    <th className="px-4 py-3 font-medium">Fecha</th>
                    <th className="px-4 py-3 text-right font-medium">Total</th>
                    <th className="px-4 py-3 text-right font-medium">Cobrado</th>
                    <th className="px-4 py-3 text-right font-medium">Pendiente</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSales.map((sale) => (
                    <tr key={sale.id} className="border-t">
                      <td className="px-4 py-3">
                        <p className="font-medium">{sale.clientName}</p>
                        <p className="text-xs capitalize text-muted-foreground">{sale.type}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatDateTime(sale.date)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {formatMoney(sale.total, sale.currency)}
                      </td>
                      <td className="px-4 py-3 text-right text-primary">
                        {formatMoney(sale.paidAmount, sale.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {sale.balance > 0 ? (
                          <span className="font-medium text-destructive">
                            {formatMoney(sale.balance, sale.currency)}
                          </span>
                        ) : (
                          <Badge className="bg-success text-success-foreground">Pagada</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          ) : (
            <EmptyState
              title="Aún no hay ventas"
              description="Registra tu primera venta para descontar inventario y reflejar el cobro en caja."
              action={
                <Button asChild size="sm">
                  <Link to="/ventas" search={{ nueva: true }}>
                    Nueva venta
                  </Link>
                </Button>
              }
            />
          )}
        </SectionCard>

        <div className="space-y-6">
          <SectionCard
            title="Stock que necesita atención"
            description="Productos en o bajo su mínimo."
          >
            {lowStock.length ? (
              <div className="space-y-3">
                {lowStock.slice(0, 5).map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{product.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Mínimo: {formatNumber(product.minStockPresentations)} {product.presentation}
                        (s)
                      </p>
                    </div>
                    <Badge className="shrink-0 bg-warning text-warning-foreground">
                      {formatNumber(product.stockPresentations)} {product.presentation}(s)
                    </Badge>
                  </div>
                ))}
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link to="/inventario">Revisar inventario</Link>
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No hay alertas de stock.</p>
            )}
          </SectionCard>

          <SectionCard
            title="Pedidos abiertos"
            description="No descuentan inventario hasta entregarse."
          >
            {pendingOrders.length ? (
              <div className="space-y-3">
                {pendingOrders.slice(0, 4).map((order) => (
                  <Link
                    key={order.id}
                    to="/pedidos"
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-accent/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{order.clientName}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.lines.length} producto(s) · {order.status}
                      </p>
                    </div>
                    <ClipboardList className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No hay pedidos pendientes.</p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { HandCoins, Plus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, TableShell } from "@/components/common";
import { ClientDialog } from "@/components/contact-dialogs";
import { ClientPaymentDialog } from "@/components/payment-dialogs";
import { getClientBalance } from "@/lib/business";
import { formatDate, formatMoney } from "@/lib/format";
import { useBusiness } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes · AlFaro Mayorista" },
      { name: "description", content: "Clientes, clasificación y cuentas por cobrar." },
      { property: "og:title", content: "Clientes · AlFaro Mayorista" },
      { property: "og:description", content: "Historial, saldos y abonos de clientes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClientsPage,
});

function ClientsPage() {
  const { state } = useBusiness();
  const pendingSales = state.sales.filter(
    (sale) => sale.balance > 0 && sale.status === "confirmada",
  );
  return (
    <div>
      <PageHeader
        title="Clientes y cuentas por cobrar"
        description="El crédito solo se permite a mayoristas registrados; los abonos entran en Caja 1."
      >
        <ClientDialog>
          <Button>
            <Plus /> Nuevo cliente
          </Button>
        </ClientDialog>
      </PageHeader>
      {state.clients.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {state.clients.map((client) => {
            const balance = getClientBalance(state, client.id);
            const sales = state.sales.filter(
              (sale) => sale.clientId === client.id && sale.status === "confirmada",
            );
            const hasPending = sales.some((sale) => sale.balance > 0);
            return (
              <Card key={client.id} className="shadow-xs">
                <CardHeader className="flex flex-row items-start justify-between space-y-0">
                  <div className="min-w-0">
                    <CardTitle className="truncate text-base">{client.name}</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {client.phone || "Sin teléfono"}
                    </p>
                  </div>
                  <Badge
                    className={
                      client.type === "mayorista"
                        ? "bg-success text-success-foreground"
                        : "bg-secondary text-secondary-foreground"
                    }
                  >
                    {client.type}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Pendiente CUP</p>
                      <p className="mt-1 font-bold">{formatMoney(balance.CUP, "CUP")}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Pendiente USD</p>
                      <p className="mt-1 font-bold">{formatMoney(balance.USD, "USD")}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {sales.length} venta(s) registrada(s)
                  </p>
                  {hasPending ? (
                    <ClientPaymentDialog clientId={client.id}>
                      <Button size="sm" className="mt-4 w-full">
                        <HandCoins /> Registrar abono
                      </Button>
                    </ClientPaymentDialog>
                  ) : (
                    <Button size="sm" variant="outline" className="mt-4 w-full" disabled>
                      Sin saldo pendiente
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No hay clientes registrados"
          description="Puedes vender con Cliente predeterminado o crear fichas para historial y crédito mayorista."
          action={
            <ClientDialog>
              <Button>
                <Plus /> Crear cliente
              </Button>
            </ClientDialog>
          }
        />
      )}
      <div className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Ventas con saldo pendiente</h2>
        {pendingSales.length ? (
          <TableShell>
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Cobrado</th>
                  <th className="px-4 py-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {pendingSales.map((sale) => (
                  <tr key={sale.id} className="border-t">
                    <td className="px-4 py-3">{formatDate(sale.date)}</td>
                    <td className="px-4 py-3 font-medium">{sale.clientName}</td>
                    <td className="px-4 py-3 text-right">
                      {formatMoney(sale.total, sale.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {formatMoney(sale.paidAmount, sale.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-destructive">
                      {formatMoney(sale.balance, sale.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        ) : (
          <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
            No hay cuentas por cobrar pendientes.
          </p>
        )}
      </div>
    </div>
  );
}

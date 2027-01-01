import { createFileRoute } from "@tanstack/react-router";
import { HandCoins, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, SectionCard } from "@/components/common";
import { SupplierDialog } from "@/components/contact-dialogs";
import { AllocateAdvanceDialog, SupplierPaymentDialog } from "@/components/payment-dialogs";
import { getSupplierBalance, getUnallocatedSupplierAdvance } from "@/lib/business";
import { formatDate, formatMoney } from "@/lib/format";
import { useBusiness } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/proveedores")({
  head: () => ({
    meta: [
      { title: "Proveedores · AlFaro Mayorista" },
      { name: "description", content: "Fichas, entregas, deudas y pagos a proveedores." },
      { property: "og:title", content: "Proveedores · AlFaro Mayorista" },
      { property: "og:description", content: "Cuentas por pagar y pagos a proveedores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SuppliersPage,
});

function SuppliersPage() {
  const { state } = useBusiness();
  const advances = state.supplierPayments.filter(
    (payment) => getUnallocatedSupplierAdvance(state, payment) > 0,
  );
  return (
    <div>
      <PageHeader
        title="Proveedores y cuentas por pagar"
        description="La deuda nace con cada entrada; los pagos y anticipos se registran en su moneda original."
      >
        <SupplierDialog>
          <Button>
            <Plus /> Nuevo proveedor
          </Button>
        </SupplierDialog>
      </PageHeader>
      {state.suppliers.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {state.suppliers.map((supplier) => {
            const balance = getSupplierBalance(state, supplier.id);
            const entries = state.entries.filter(
              (entry) => entry.supplierId === supplier.id && entry.status === "confirmada",
            );
            return (
              <Card key={supplier.id} className="shadow-xs">
                <CardHeader>
                  <CardTitle className="text-base">{supplier.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {supplier.phone || "Sin teléfono"}
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Deuda CUP</p>
                      <p className="mt-1 font-bold">{formatMoney(balance.CUP, "CUP")}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Deuda USD</p>
                      <p className="mt-1 font-bold">{formatMoney(balance.USD, "USD")}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {entries.length} entrega(s) ·{" "}
                    {state.supplierPayments.filter((p) => p.supplierId === supplier.id).length}{" "}
                    pago(s)
                  </p>
                  <SupplierPaymentDialog supplierId={supplier.id}>
                    <Button size="sm" variant="outline" className="mt-4 w-full">
                      <HandCoins /> Pagar o anticipar
                    </Button>
                  </SupplierPaymentDialog>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No hay proveedores"
          description="Crea un proveedor antes de registrar mercancía recibida con saldo pendiente."
          action={
            <SupplierDialog>
              <Button>
                <Plus /> Crear proveedor
              </Button>
            </SupplierDialog>
          }
        />
      )}
      <div className="mt-6">
        <SectionCard
          title="Anticipos disponibles"
          description="Asignarlos a una entrega reduce la deuda sin volver a descontar caja."
        >
          {advances.length ? (
            <div className="space-y-3">
              {advances.map((payment) => {
                const supplier = state.suppliers.find((item) => item.id === payment.supplierId);
                const available = getUnallocatedSupplierAdvance(state, payment);
                return (
                  <div
                    key={payment.id}
                    className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium">{supplier?.name ?? "Proveedor"}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(payment.date)} · disponible{" "}
                        {formatMoney(available, payment.currency)}
                      </p>
                    </div>
                    <AllocateAdvanceDialog payment={payment}>
                      <Button size="sm" variant="outline">
                        Asignar a entrega
                      </Button>
                    </AllocateAdvanceDialog>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No hay anticipos pendientes de asignar.</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

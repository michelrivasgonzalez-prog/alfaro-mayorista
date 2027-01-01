import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  CircleDollarSign,
  Eye,
  FileText,
  FilterX,
  HandCoins,
  PackagePlus,
  Pencil,
  Plus,
  WalletCards,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState, PageHeader, StatCard, TableShell } from "@/components/common";
import { AnnulEntryDialog, ConfirmEntryDialog, EntryFormDialog } from "@/components/entry-dialogs";
import { SupplierPaymentDialog } from "@/components/payment-dialogs";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { useBusiness } from "@/lib/store";
import type { GoodsEntry } from "@/lib/types";

interface EntrySearch {
  nueva?: boolean;
  proveedor?: string;
  estado?: string;
  desde?: string;
  hasta?: string;
}

export const Route = createFileRoute("/_authenticated/entradas")({
  validateSearch: (search): EntrySearch => {
    const result: EntrySearch = {};
    if (search["nueva"] === true || search["nueva"] === "1") result.nueva = true;
    for (const key of ["proveedor", "estado", "desde", "hasta"] as const) {
      const value = search[key];
      if (typeof value === "string" && value) result[key] = value;
    }
    return result;
  },
  head: () => ({
    meta: [
      { title: "Entradas · AlFaro Mayorista" },
      { name: "description", content: "Entradas de mercancía, inventario y cuentas por pagar." },
      { property: "og:title", content: "Entradas · AlFaro Mayorista" },
      { property: "og:description", content: "Recepción, costos, pagos y deudas con proveedores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EntriesPage,
});

function EntryStatusBadge({ status }: { status: GoodsEntry["status"] }) {
  const styles = {
    borrador: "bg-secondary text-secondary-foreground",
    confirmada: "bg-success text-success-foreground",
    anulada: "bg-muted text-muted-foreground",
  };
  const labels = { borrador: "Borrador", confirmada: "Confirmada", anulada: "Anulada" };
  return <Badge className={styles[status]}>{labels[status]}</Badge>;
}

function EntriesPage() {
  const { state } = useBusiness();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const editingEntry =
    state.entries.find((entry) => entry.id === editingId && entry.status === "borrador") ?? null;
  const selectedEntry = state.entries.find((entry) => entry.id === selectedId) ?? null;
  const confirmed = state.entries.filter((entry) => entry.status === "confirmada");
  const totals = { CUP: 0, USD: 0 };
  const paid = { CUP: 0, USD: 0 };
  const pending = { CUP: 0, USD: 0 };
  for (const entry of confirmed) {
    totals[entry.currency] += entry.total;
    paid[entry.currency] += entry.paidAmount;
    pending[entry.currency] += entry.balance;
  }
  const entries = [...state.entries]
    .filter((entry) => !search.proveedor || entry.supplierId === search.proveedor)
    .filter((entry) => !search.estado || entry.status === search.estado)
    .filter((entry) => !search.desde || entry.date.slice(0, 10) >= search.desde)
    .filter((entry) => !search.hasta || entry.date.slice(0, 10) <= search.hasta)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const hasFilters = Boolean(search.proveedor || search.estado || search.desde || search.hasta);

  function updateFilter(key: "proveedor" | "estado" | "desde" | "hasta", value: string) {
    void navigate({
      to: ".",
      replace: true,
      search: (previous) => {
        const next = { ...previous };
        if (value && value !== "todos") next[key] = value;
        else delete next[key];
        return next;
      },
    });
  }

  function openNew() {
    setEditingId(null);
    void navigate({ to: ".", search: (previous) => ({ ...previous, nueva: true }) });
  }

  function closeForm() {
    setEditingId(null);
    void navigate({
      to: ".",
      replace: true,
      search: (previous) => {
        const next = { ...previous };
        delete next.nueva;
        return next;
      },
    });
  }

  return (
    <div>
      <PageHeader
        title="Entradas de mercancía"
        description="Borradores sin efectos, recepción con costo promedio y deudas separadas por moneda."
      >
        <Button onClick={openNew}>
          <Plus /> Nueva entrada
        </Button>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          title="Mercancía confirmada"
          value={formatMoney(totals.CUP, "CUP")}
          description={`${formatMoney(totals.USD, "USD")} en operaciones USD`}
          icon={PackagePlus}
        />
        <StatCard
          title="Pagado a proveedores"
          value={formatMoney(paid.CUP, "CUP")}
          description={`${formatMoney(paid.USD, "USD")} pagado en USD`}
          icon={HandCoins}
          tone="success"
        />
        <StatCard
          title="Pendiente por pagar"
          value={formatMoney(pending.CUP, "CUP")}
          description={`${formatMoney(pending.USD, "USD")} pendiente en USD`}
          icon={WalletCards}
          tone="warning"
        />
      </div>

      <div className="my-5 grid gap-3 rounded-lg border bg-card p-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_auto] lg:items-end">
        <div className="space-y-2">
          <Label>Proveedor</Label>
          <Select
            value={search.proveedor ?? "todos"}
            onValueChange={(value) => updateFilter("proveedor", value)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los proveedores</SelectItem>
              {state.suppliers.map((supplier) => (
                <SelectItem key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Estado</Label>
          <Select
            value={search.estado ?? "todos"}
            onValueChange={(value) => updateFilter("estado", value)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los estados</SelectItem>
              <SelectItem value="borrador">Borrador</SelectItem>
              <SelectItem value="confirmada">Confirmada</SelectItem>
              <SelectItem value="anulada">Anulada</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="entries-from">Desde</Label>
          <Input
            id="entries-from"
            type="date"
            value={search.desde ?? ""}
            onChange={(event) => updateFilter("desde", event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="entries-to">Hasta</Label>
          <Input
            id="entries-to"
            type="date"
            value={search.hasta ?? ""}
            onChange={(event) => updateFilter("hasta", event.target.value)}
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Quitar filtros"
          disabled={!hasFilters}
          onClick={() =>
            void navigate({
              to: ".",
              replace: true,
              search: (previous) => (previous.nueva ? { nueva: true } : {}),
            })
          }
        >
          <FilterX />
        </Button>
      </div>

      {entries.length ? (
        <>
          <div className="space-y-3 md:hidden">
            {entries.map((entry) => {
              const supplier = state.suppliers.find((item) => item.id === entry.supplierId);
              return (
                <button
                  key={entry.id}
                  type="button"
                  className="w-full rounded-lg border bg-card p-4 text-left shadow-xs"
                  onClick={() => setSelectedId(entry.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{supplier?.name ?? "Proveedor"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDate(entry.date)} · {entry.reference || entry.id.slice(-8)}
                      </p>
                    </div>
                    <EntryStatusBadge status={entry.status} />
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="mt-1 font-medium">{formatMoney(entry.total, entry.currency)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Pagado</p>
                      <p className="mt-1">{formatMoney(entry.paidAmount, entry.currency)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Pendiente</p>
                      <p className="mt-1">{formatMoney(entry.balance, entry.currency)}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="hidden md:block">
            <TableShell>
              <table className="w-full min-w-[960px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Fecha / referencia</th>
                    <th className="px-4 py-3 font-medium">Proveedor</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                    <th className="px-4 py-3 text-right font-medium">Total</th>
                    <th className="px-4 py-3 text-right font-medium">Pagado</th>
                    <th className="px-4 py-3 text-right font-medium">Pendiente</th>
                    <th className="px-4 py-3 text-right font-medium">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => {
                    const supplier = state.suppliers.find((item) => item.id === entry.supplierId);
                    return (
                      <tr key={entry.id} className="border-t">
                        <td className="px-4 py-3">
                          <p>{formatDate(entry.date)}</p>
                          <p className="text-xs text-muted-foreground">
                            {entry.reference || entry.id.slice(-8)}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-medium">{supplier?.name ?? "Proveedor"}</td>
                        <td className="px-4 py-3">
                          <EntryStatusBadge status={entry.status} />
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          {formatMoney(entry.total, entry.currency)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatMoney(entry.paidAmount, entry.currency)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatMoney(entry.balance, entry.currency)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="ghost" size="sm" onClick={() => setSelectedId(entry.id)}>
                            <Eye /> Ver
                          </Button>
                        </td>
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
          title={state.entries.length ? "No hay entradas con estos filtros" : "Aún no hay entradas"}
          description={
            state.entries.length
              ? "Cambia o quita los filtros para ver otras recepciones."
              : "Crea un borrador o confirma la primera recepción de mercancía."
          }
          action={
            <Button onClick={openNew}>
              <Plus /> Nueva entrada
            </Button>
          }
        />
      )}

      {search.nueva || editingEntry ? (
        <EntryFormDialog entry={editingEntry} onClose={closeForm} />
      ) : null}
      {selectedEntry ? (
        <EntryDetailDialog
          entry={selectedEntry}
          onClose={() => setSelectedId(null)}
          onEdit={() => {
            setEditingId(selectedEntry.id);
            setSelectedId(null);
          }}
        />
      ) : null}
    </div>
  );
}

function EntryDetailDialog({
  entry,
  onClose,
  onEdit,
}: {
  entry: GoodsEntry;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { state } = useBusiness();
  const supplier = state.suppliers.find((item) => item.id === entry.supplierId);
  const payments = state.supplierPayments.filter((payment) =>
    payment.allocations.some((allocation) => allocation.documentId === entry.id),
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            Entrada {entry.reference || entry.id.slice(-8)}{" "}
            <EntryStatusBadge status={entry.status} />
          </DialogTitle>
          <DialogDescription>
            {supplier?.name ?? "Proveedor"} · {formatDate(entry.date)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/60 p-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="mt-1 font-bold">{formatMoney(entry.total, entry.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Pagado</p>
            <p className="mt-1 font-bold">{formatMoney(entry.paidAmount, entry.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Pendiente</p>
            <p className="mt-1 font-bold">{formatMoney(entry.balance, entry.currency)}</p>
          </div>
        </div>
        {entry.notes ? <p className="text-sm text-muted-foreground">{entry.notes}</p> : null}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Productos y equivalencias</h3>
          {entry.lines.map((line, index) => {
            const product = state.products.find((item) => item.id === line.productId);
            const units = line.unitsPerPresentation ?? product?.unitsPerPresentation ?? 0;
            const baseQuantity = line.baseQuantity ?? line.quantity * units;
            return (
              <div key={`${line.productId}-${index}`} className="rounded-lg border p-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{product?.name ?? "Producto"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatNumber(line.quantity)}{" "}
                      {line.presentation ?? product?.presentation ?? "presentación"}(s) ×{" "}
                      {formatNumber(units)} ={" "}
                      <strong>
                        {formatNumber(baseQuantity)}{" "}
                        {line.baseUnit ?? product?.baseUnit ?? "unidad"}
                      </strong>
                    </p>
                  </div>
                  <p className="shrink-0 font-medium">{formatMoney(line.total, entry.currency)}</p>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Costo unitario: {formatMoney(line.unitCost, entry.currency)} · Costo aplicado:{" "}
                  {formatMoney(line.unitCostCUP, "CUP")}/presentación
                </p>
              </div>
            );
          })}
        </div>
        <div className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <CircleDollarSign className="h-4 w-4" /> Pagos vinculados
          </h3>
          {payments.length ? (
            payments.map((payment) => {
              const applied = payment.allocations
                .filter((allocation) => allocation.documentId === entry.id)
                .reduce((sum, allocation) => sum + allocation.amount, 0);
              return (
                <div
                  key={payment.id}
                  className="flex items-center justify-between gap-3 rounded-md bg-muted/40 px-3 py-2 text-sm"
                >
                  <span>{formatDateTime(payment.createdAt)}</span>
                  <strong>{formatMoney(applied, payment.currency)}</strong>
                </div>
              );
            })
          ) : (
            <p className="text-sm text-muted-foreground">No hay pagos vinculados a esta entrada.</p>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          Registrada por {entry.createdBy} · {formatDateTime(entry.createdAt)}
          {entry.confirmedAt ? ` · Confirmada ${formatDateTime(entry.confirmedAt)}` : ""}
        </div>
        {entry.status === "anulada" ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <p className="font-medium">Anulada por {entry.annulledBy ?? "Usuario"}</p>
            <p className="mt-1">{entry.annulmentReason ?? "Sin motivo registrado"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Saldo revertido: {formatMoney(entry.annulledBalance ?? 0, entry.currency)}. Los pagos
              conservan su historial y vuelven a estar disponibles como anticipos.
            </p>
          </div>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          {entry.status === "borrador" ? (
            <>
              <Button variant="outline" onClick={onEdit}>
                <Pencil /> Editar borrador
              </Button>
              <ConfirmEntryDialog entry={entry}>
                <Button>
                  <FileText /> Confirmar entrada
                </Button>
              </ConfirmEntryDialog>
            </>
          ) : null}
          {entry.status === "confirmada" && entry.balance > 0 ? (
            <SupplierPaymentDialog supplierId={entry.supplierId} fixedEntryId={entry.id}>
              <Button variant="outline">
                <HandCoins /> Abonar a esta entrada
              </Button>
            </SupplierPaymentDialog>
          ) : null}
          {entry.status === "confirmada" ? (
            <AnnulEntryDialog entry={entry}>
              <Button variant="destructive">Anular con motivo</Button>
            </AnnulEntryDialog>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState, type FormEvent, type ReactNode } from "react";
import { PackagePlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/components/common";
import { ProductDialog } from "@/components/product-dialog";
import { SupplierDialog } from "@/components/contact-dialogs";
import { formatMoney, formatNumber, todayISO } from "@/lib/format";
import { useBusiness } from "@/lib/store";
import type { EntryDraftInput } from "@/lib/business";
import type { Currency, GoodsEntry } from "@/lib/types";

interface FormLine {
  key: string;
  productId: string;
  quantity: string;
  unitCost: string;
}

function emptyLine(): FormLine {
  return { key: crypto.randomUUID(), productId: "", quantity: "1", unitCost: "" };
}

export function EntryFormDialog({
  entry,
  onClose,
}: {
  entry: GoodsEntry | null;
  onClose: () => void;
}) {
  const { state, actions, currentUser } = useBusiness();
  const [supplierId, setSupplierId] = useState(entry?.supplierId ?? "");
  const [date, setDate] = useState(entry?.date.slice(0, 10) ?? todayISO());
  const [reference, setReference] = useState(entry?.reference ?? "");
  const [currency, setCurrency] = useState<Currency>(entry?.currency ?? "CUP");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [paidAmount, setPaidAmount] = useState("0");
  const [boxId, setBoxId] = useState(
    state.cashBoxes.find((box) => box.isDefault)?.id ?? state.cashBoxes[0]?.id ?? "",
  );
  const [lines, setLines] = useState<FormLine[]>(() =>
    entry
      ? entry.lines.map((line) => ({
          key: crypto.randomUUID(),
          productId: line.productId,
          quantity: String(line.quantity),
          unitCost: String(line.unitCost),
        }))
      : [emptyLine()],
  );
  const [pending, setPending] = useState<"borrador" | "confirmada" | null>(null);
  const products = state.products.filter((product) => product.active);
  const total = lines.reduce(
    (sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitCost) || 0),
    0,
  );

  function updateLine(key: string, values: Partial<FormLine>) {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...values } : line)),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const intent =
      submitter?.getAttribute("data-intent") === "confirmada" ? "confirmada" : "borrador";
    const input: EntryDraftInput = {
      supplierId,
      date,
      reference,
      currency,
      notes,
      createdBy: currentUser,
      lines: lines.map((line) => ({
        productId: line.productId,
        quantity: Number(line.quantity),
        unitCost: Number(line.unitCost),
      })),
    };
    setPending(intent);
    try {
      if (intent === "borrador") {
        await actions.saveEntryDraft(input, entry?.id);
        toast.success(
          entry ? "Borrador actualizado sin mover inventario ni deudas." : "Borrador guardado.",
        );
      } else {
        const confirmation = { paidAmount: Number(paidAmount), boxId, createdBy: currentUser };
        if (entry) await actions.confirmEntry(entry.id, confirmation, input);
        else await actions.createEntry({ ...input, ...confirmation });
        toast.success("Entrada confirmada: inventario y cuenta por pagar actualizados.");
      }
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPending(null);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {entry ? "Editar borrador de entrada" : "Nueva entrada de mercancía"}
          </DialogTitle>
          <DialogDescription>
            El borrador no cambia existencias ni saldos. Al confirmar se actualizan inventario y
            cuenta por pagar.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2 sm:col-span-2">
              <Label>Proveedor</Label>
              <div className="flex gap-2">
                <Select value={supplierId} onValueChange={setSupplierId}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Selecciona un proveedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {state.suppliers.map((supplier) => (
                      <SelectItem key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <SupplierDialog>
                  <Button type="button" variant="outline" size="icon" aria-label="Crear proveedor">
                    <Plus />
                  </Button>
                </SupplierDialog>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="entry-date">Fecha</Label>
              <Input
                id="entry-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="entry-reference">Referencia o documento</Label>
              <Input
                id="entry-reference"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="Factura, albarán…"
              />
            </div>
            <div className="space-y-2">
              <Label>Moneda de la operación</Label>
              <Select value={currency} onValueChange={(value) => setCurrency(value as Currency)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CUP">CUP</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="entry-notes">Observaciones</Label>
              <Input
                id="entry-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Detalles de la recepción"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">Productos recibidos</h3>
                <p className="text-xs text-muted-foreground">
                  Cantidades y costos por presentación comercial.
                </p>
              </div>
              <ProductDialog>
                <Button type="button" variant="outline" size="sm">
                  <Plus /> Nuevo producto
                </Button>
              </ProductDialog>
            </div>
            {lines.map((line, index) => {
              const product = products.find((item) => item.id === line.productId);
              const quantity = Number(line.quantity) || 0;
              const baseQuantity = product ? quantity * product.unitsPerPresentation : 0;
              const subtotal = quantity * (Number(line.unitCost) || 0);
              return (
                <div key={line.key} className="rounded-lg border bg-card p-3">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_auto] lg:items-end">
                    <div className="space-y-2 sm:col-span-2 lg:col-span-1">
                      <Label>Producto y presentación · línea {index + 1}</Label>
                      <Select
                        value={line.productId}
                        onValueChange={(value) => updateLine(line.key, { productId: value })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona un producto" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {item.name} · {item.presentation}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`entry-quantity-${line.key}`}>Cantidad</Label>
                      <Input
                        id={`entry-quantity-${line.key}`}
                        type="number"
                        min={product?.allowFraction ? "0.001" : "1"}
                        step={product?.allowFraction ? "0.001" : "1"}
                        value={line.quantity}
                        onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`entry-cost-${line.key}`}>Costo unitario ({currency})</Label>
                      <Input
                        id={`entry-cost-${line.key}`}
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={line.unitCost}
                        onChange={(event) => updateLine(line.key, { unitCost: event.target.value })}
                        required
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Quitar línea ${index + 1}`}
                      disabled={lines.length === 1}
                      onClick={() =>
                        setLines((current) => current.filter((item) => item.key !== line.key))
                      }
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-col gap-1 rounded-md bg-muted/60 px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-muted-foreground">
                      {product
                        ? `${formatNumber(quantity)} ${product.presentation}(s) × ${formatNumber(product.unitsPerPresentation)} = ${formatNumber(baseQuantity)} ${product.baseUnit}`
                        : "Selecciona un producto para ver su equivalencia."}
                    </span>
                    <span className="font-semibold">
                      Subtotal: {formatMoney(subtotal, currency)}
                    </span>
                  </div>
                </div>
              );
            })}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLines((current) => [...current, emptyLine()])}
            >
              <PackagePlus /> Añadir otra línea
            </Button>
          </div>

          <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="entry-paid">Pago al recibir ({currency})</Label>
              <Input
                id="entry-paid"
                type="number"
                min="0"
                max={total}
                step="0.01"
                value={paidAmount}
                onChange={(event) => setPaidAmount(event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Déjalo en cero para recibir a crédito. Solo este importe saldrá de caja.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Caja del pago</Label>
              <Select value={boxId} onValueChange={setBoxId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {state.cashBoxes
                    .filter((box) => box.active)
                    .map((box) => (
                      <SelectItem key={box.id} value={box.id}>
                        {box.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <p className="text-sm">
                Pendiente:{" "}
                <strong>
                  {formatMoney(Math.max(0, total - (Number(paidAmount) || 0)), currency)}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-secondary px-4 py-3">
            <span className="text-sm font-medium">Total de la entrada</span>
            <strong>{formatMoney(total, currency)}</strong>
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={pending !== null} onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="outline"
              data-intent="borrador"
              disabled={pending !== null}
            >
              {pending === "borrador" ? "Guardando…" : "Guardar borrador"}
            </Button>
            <Button type="submit" data-intent="confirmada" disabled={pending !== null}>
              {pending === "confirmada"
                ? "Confirmando…"
                : entry
                  ? "Guardar y confirmar"
                  : "Confirmar entrada"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmEntryDialog({
  entry,
  children,
}: {
  entry: GoodsEntry;
  children: ReactNode;
}) {
  const { state, actions, currentUser } = useBusiness();
  const [open, setOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState("0");
  const [boxId, setBoxId] = useState(
    state.cashBoxes.find((box) => box.isDefault)?.id ?? state.cashBoxes[0]?.id ?? "",
  );
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await actions.confirmEntry(entry.id, {
        paidAmount: Number(paidAmount),
        boxId,
        createdBy: currentUser,
      });
      toast.success("Borrador confirmado una sola vez.");
      setOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmar entrada</DialogTitle>
          <DialogDescription>
            Se aumentará el inventario y nacerá la deuda por el importe no pagado. Esta acción no se
            puede repetir sobre el mismo borrador.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-lg bg-muted/60 p-3 text-sm">
            Total: <strong>{formatMoney(entry.total, entry.currency)}</strong>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-entry-paid">Pago al recibir ({entry.currency})</Label>
            <Input
              id="confirm-entry-paid"
              type="number"
              min="0"
              max={entry.total}
              step="0.01"
              value={paidAmount}
              onChange={(event) => setPaidAmount(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Caja del pago</Label>
            <Select value={boxId} onValueChange={setBoxId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {state.cashBoxes
                  .filter((box) => box.active)
                  .map((box) => (
                    <SelectItem key={box.id} value={box.id}>
                      {box.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Confirmando…" : "Confirmar entrada"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AnnulEntryDialog({ entry, children }: { entry: GoodsEntry; children: ReactNode }) {
  const { actions, currentUser } = useBusiness();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await actions.annulEntry(entry.id, reason, currentUser);
      toast.success("Entrada anulada con reversión de inventario y deuda.");
      setReason("");
      setOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Anular entrada confirmada</DialogTitle>
          <DialogDescription>
            No se borrará el historial. Se revertirán existencias y saldo pendiente; los pagos ya
            realizados quedarán disponibles como anticipos, sin devolver ni duplicar efectivo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="annul-entry-reason">Motivo obligatorio</Label>
            <Textarea
              id="annul-entry-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
              placeholder="Explica por qué se anula esta recepción"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="destructive" disabled={pending || !reason.trim()}>
              {pending ? "Anulando…" : "Anular con reversión"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

import { useState, type FormEvent, type ReactNode } from "react";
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
import { getUnallocatedSupplierAdvance } from "@/lib/business";
import { formatDate, formatMoney } from "@/lib/format";
import { useBusiness } from "@/lib/store";
import type { Currency, SupplierPayment } from "@/lib/types";

export function ClientPaymentDialog({
  clientId,
  children,
}: {
  clientId: string;
  children: ReactNode;
}) {
  const { state, actions, currentUser } = useBusiness();
  const [open, setOpen] = useState(false);
  const [saleId, setSaleId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const sales = state.sales.filter(
    (sale) => sale.clientId === clientId && sale.balance > 0 && sale.status === "confirmada",
  );
  const sale = sales.find((item) => item.id === saleId);
  const boxId = state.cashBoxes.find((box) => box.isDefault)?.id ?? state.cashBoxes[0]?.id ?? "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!sale) return;
    setPending(true);
    try {
      await actions.registerClientPayment({
        clientId,
        saleId: sale.id,
        amount: Number(amount),
        boxId,
        date: new Date().toISOString(),
        notes,
        createdBy: currentUser,
      });
      toast.success("Abono cobrado y registrado en Caja 1.");
      setOpen(false);
      setSaleId("");
      setAmount("");
      setNotes("");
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
          <DialogTitle>Registrar abono de cliente</DialogTitle>
          <DialogDescription>
            El importe entra en caja y reduce el saldo de la venta seleccionada.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Venta pendiente</Label>
            <Select
              value={saleId}
              onValueChange={(value) => {
                setSaleId(value);
                const selected = sales.find((item) => item.id === value);
                if (selected) setAmount(String(selected.balance));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona una venta" />
              </SelectTrigger>
              <SelectContent>
                {sales.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {formatDate(item.date)} · {formatMoney(item.balance, item.currency)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="client-payment-amount">
              Importe cobrado {sale ? `(${sale.currency})` : ""}
            </Label>
            <Input
              id="client-payment-amount"
              type="number"
              min="0.01"
              max={sale?.balance}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="client-payment-notes">Notas</Label>
            <Textarea
              id="client-payment-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || !sale}>
              {pending ? "Guardando…" : "Confirmar abono"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SupplierPaymentDialog({
  supplierId,
  fixedEntryId,
  children,
}: {
  supplierId: string;
  fixedEntryId?: string;
  children: ReactNode;
}) {
  const { state, actions, currentUser } = useBusiness();
  const [open, setOpen] = useState(false);
  const [entryId, setEntryId] = useState(fixedEntryId ?? "");
  const [currency, setCurrency] = useState<Currency>("CUP");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const entries = state.entries.filter(
    (entry) =>
      entry.supplierId === supplierId && entry.balance > 0 && entry.status === "confirmada",
  );
  const entry = entries.find((item) => item.id === entryId);
  const boxId = state.cashBoxes.find((box) => box.isDefault)?.id ?? state.cashBoxes[0]?.id ?? "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      if (entryId === "anticipo") {
        await actions.registerSupplierAdvance({
          supplierId,
          currency,
          amount: Number(amount),
          boxId,
          date: new Date().toISOString(),
          notes,
          createdBy: currentUser,
        });
      } else {
        if (!entry) throw new Error("Selecciona una entrada o Anticipo.");
        await actions.registerSupplierPayment({
          supplierId,
          entryId: entry.id,
          amount: Number(amount),
          boxId,
          date: new Date().toISOString(),
          notes,
          createdBy: currentUser,
        });
      }
      toast.success("Pago registrado y descontado de caja.");
      setOpen(false);
      setEntryId(fixedEntryId ?? "");
      setAmount("");
      setNotes("");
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
          <DialogTitle>Pagar a proveedor</DialogTitle>
          <DialogDescription>
            Puedes abonar a una entrega o registrar un anticipo sin asignar.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {fixedEntryId && entry ? (
            <div className="rounded-lg bg-muted/60 p-3 text-sm">
              Entrada del {formatDate(entry.date)} · saldo{" "}
              <strong>{formatMoney(entry.balance, entry.currency)}</strong>
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Entrega o modalidad</Label>
              <Select
                value={entryId}
                onValueChange={(value) => {
                  setEntryId(value);
                  const selected = entries.find((item) => item.id === value);
                  if (selected) {
                    setAmount(String(selected.balance));
                    setCurrency(selected.currency);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona una opción" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="anticipo">Anticipo sin entrega</SelectItem>
                  {entries.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {formatDate(item.date)} · saldo {formatMoney(item.balance, item.currency)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {entryId === "anticipo" ? (
            <div className="space-y-2">
              <Label>Moneda del anticipo</Label>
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
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="supplier-payment-amount">
              Importe pagado ({entry?.currency ?? currency})
            </Label>
            <Input
              id="supplier-payment-amount"
              type="number"
              min="0.01"
              max={entry?.balance}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="supplier-payment-notes">Notas</Label>
            <Textarea
              id="supplier-payment-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || !entryId}>
              {pending ? "Guardando…" : "Confirmar pago"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AllocateAdvanceDialog({
  payment,
  children,
}: {
  payment: SupplierPayment;
  children: ReactNode;
}) {
  const { state, actions } = useBusiness();
  const [open, setOpen] = useState(false);
  const [entryId, setEntryId] = useState("");
  const [amount, setAmount] = useState("");
  const [pending, setPending] = useState(false);
  const available = getUnallocatedSupplierAdvance(state, payment);
  const entries = state.entries.filter(
    (entry) =>
      entry.supplierId === payment.supplierId &&
      entry.currency === payment.currency &&
      entry.balance > 0 &&
      entry.status === "confirmada",
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await actions.allocateSupplierAdvance(payment.id, entryId, Number(amount));
      toast.success("Anticipo asignado sin crear otro movimiento de caja.");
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
          <DialogTitle>Asignar anticipo a una entrega</DialogTitle>
          <DialogDescription>
            Disponible: {formatMoney(available, payment.currency)}. Esta acción no vuelve a mover
            caja.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Entrada pendiente</Label>
            <Select
              value={entryId}
              onValueChange={(value) => {
                setEntryId(value);
                const selected = entries.find((item) => item.id === value);
                if (selected) setAmount(String(Math.min(available, selected.balance)));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona una entrada" />
              </SelectTrigger>
              <SelectContent>
                {entries.map((entry) => (
                  <SelectItem key={entry.id} value={entry.id}>
                    {formatDate(entry.date)} · {formatMoney(entry.balance, entry.currency)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="advance-amount">Importe a asignar</Label>
            <Input
              id="advance-amount"
              type="number"
              min="0.01"
              max={available}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || !entryId}>
              {pending ? "Asignando…" : "Asignar anticipo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* eslint-disable prettier/prettier -- Keep the mobile cash workflow JSX compact. */
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getErrorMessage } from "@/components/common";
import { getCashBalance } from "@/lib/business";
import { formatMoney, todayISO } from "@/lib/format";
import { useBusiness } from "@/lib/store";
import type { CashMovementType, Currency } from "@/lib/types";

type ManualMovementType = Extract<CashMovementType, "apertura" | "retiro" | "ingreso" | "egreso" | "ajuste">;

export function CashMovementDialog({ boxId, children }: { boxId: string; children: ReactNode }) {
  const { state, actions, currentUser } = useBusiness();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState<ManualMovementType>("ingreso");
  const [direction, setDirection] = useState<"entrada" | "salida">("entrada");
  const [currency, setCurrency] = useState<Currency>("CUP");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const balance = getCashBalance(state, currency, boxId);
  const movementDirection = type === "retiro" || type === "egreso" ? "salida" : type === "ajuste" ? direction : "entrada";
  const value = Number(amount);
  const insufficient = movementDirection === "salida" && Number.isFinite(value) && value > balance;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("El importe debe ser mayor que cero.");
      return;
    }
    if (insufficient) {
      toast.error("El saldo de caja no alcanza para este egreso.");
      return;
    }
    setSaving(true);
    try {
      await actions.registerManualCashMovement({
        date, type, direction: movementDirection, currency, amount: value, boxId,
        description, createdBy: currentUser,
      });
      toast.success("Movimiento registrado en caja.");
      setOpen(false);
      setAmount("");
      setDescription("");
      setType("ingreso");
      setDate(todayISO());
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar movimiento de caja</DialogTitle>
          <DialogDescription>Registra aperturas, ingresos, retiros, egresos o ajustes manuales. Las ventas, abonos, pagos y gastos se registran desde sus propios módulos.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Tipo de movimiento</Label>
              <Select value={type} onValueChange={(next) => setType(next as ManualMovementType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="apertura">Apertura</SelectItem>
                  <SelectItem value="ingreso">Ingreso manual</SelectItem>
                  <SelectItem value="retiro">Retiro</SelectItem>
                  <SelectItem value="egreso">Egreso manual</SelectItem>
                  <SelectItem value="ajuste">Ajuste</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Moneda</Label>
              <Select value={currency} onValueChange={(next) => setCurrency(next as Currency)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="CUP">CUP</SelectItem><SelectItem value="USD">USD</SelectItem></SelectContent>
              </Select>
            </div>
            {type === "ajuste" ? (
              <div className="space-y-2">
                <Label>Dirección del ajuste</Label>
                <Select value={direction} onValueChange={(next) => setDirection(next as "entrada" | "salida")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="entrada">Aumentar saldo</SelectItem><SelectItem value="salida">Disminuir saldo</SelectItem></SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="cash-movement-date">Fecha</Label>
              <Input id="cash-movement-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cash-movement-amount">Importe ({currency})</Label>
              <Input id="cash-movement-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required />
              <p className="text-xs text-muted-foreground">Saldo actual: {formatMoney(balance, currency)}</p>
              {insufficient ? <p className="text-xs text-destructive">Saldo insuficiente para este movimiento de salida.</p> : null}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cash-movement-description">Motivo / descripción</Label>
            <Textarea id="cash-movement-description" value={description} onChange={(event) => setDescription(event.target.value)} required />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving || insufficient}>{saving ? "Guardando…" : "Guardar movimiento"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CashCountDialog({ boxId, children }: { boxId: string; children: ReactNode }) {
  const { state, actions, currentUser } = useBusiness();
  const [open, setOpen] = useState(false);
  const [currency, setCurrency] = useState<Currency>("CUP");
  const [physicalAmount, setPhysicalAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const expected = getCashBalance(state, currency, boxId);
  const difference = physicalAmount === "" ? null : Number(physicalAmount) - expected;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await actions.recordCashCount({
        boxId, date: todayISO(), currency, physicalAmount: Number(physicalAmount), notes, createdBy: currentUser,
      });
      toast.success("Arqueo registrado. El saldo contable no se modificó.");
      setOpen(false);
      setPhysicalAmount("");
      setNotes("");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Arqueo de efectivo</DialogTitle>
          <DialogDescription>Compara el efectivo físico con el saldo contable. El arqueo registra la diferencia, pero no crea movimientos ni corrige la caja automáticamente.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Moneda</Label>
            <Select value={currency} onValueChange={(next) => setCurrency(next as Currency)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="CUP">CUP</SelectItem><SelectItem value="USD">USD</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3 text-sm">
            <div><p className="text-xs text-muted-foreground">Saldo contable</p><p className="mt-1 font-semibold">{formatMoney(expected, currency)}</p></div>
            <div><p className="text-xs text-muted-foreground">Diferencia estimada</p><p className={difference !== null && difference < 0 ? "mt-1 font-semibold text-destructive" : "mt-1 font-semibold"}>{difference === null ? "—" : formatMoney(difference, currency)}</p></div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cash-count-physical">Efectivo físico contado ({currency})</Label>
            <Input id="cash-count-physical" type="number" min="0" step="0.01" value={physicalAmount} onChange={(event) => setPhysicalAmount(event.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cash-count-notes">Observaciones</Label>
            <Textarea id="cash-count-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving || physicalAmount === ""}>{saving ? "Guardando…" : "Registrar arqueo"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CashBoxDialog({ children }: { children: ReactNode }) {
  const { actions } = useBusiness();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await actions.addCashBox(name);
      toast.success("Caja creada.");
      setOpen(false);
      setName("");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Nueva caja</DialogTitle><DialogDescription>Crea una caja independiente para separar el efectivo por punto o responsable.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="cash-box-name">Nombre de la caja</Label><Input id="cash-box-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej.: Caja principal" required /></div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button><Button type="submit" disabled={saving}>{saving ? "Creando…" : "Crear caja"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

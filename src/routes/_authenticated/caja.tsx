/* eslint-disable prettier/prettier -- Keep the mobile cash workflow JSX compact. */
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Banknote, CheckCircle2, CircleDollarSign, Plus, Star, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, StatCard, TableShell, getErrorMessage } from "@/components/common";
import { CashBoxDialog, CashCountDialog, CashMovementDialog } from "@/components/cash-dialogs";
import { formatDate, formatDateTime, formatMoney, movementTypeLabels, todayISO } from "@/lib/format";
import { getCashBalance, getCashCloseSummary } from "@/lib/business";
import { useBusiness } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/caja")({
  head: () => ({
    meta: [
      { title: "Caja · AlFaro Mayorista" },
      { name: "description", content: "Saldos CUP y USD, movimientos y arqueos." },
      { property: "og:title", content: "Caja · AlFaro Mayorista" },
      { property: "og:description", content: "Control de efectivo por moneda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CashPage,
});

function CashPage() {
  const { state, actions } = useBusiness();
  const activeBoxes = state.cashBoxes.filter((box) => box.active);
  const [boxId, setBoxId] = useState(state.cashBoxes.find((box) => box.isDefault && box.active)?.id ?? activeBoxes[0]?.id ?? "");
  const [closeDate, setCloseDate] = useState(todayISO());
  const selectedBox = state.cashBoxes.find((box) => box.id === boxId);
  const cupBalance = getCashBalance(state, "CUP", boxId);
  const usdBalance = getCashBalance(state, "USD", boxId);
  const movements = useMemo(() => state.cashMovements.filter((movement) => movement.boxId === boxId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state.cashMovements, boxId]);
  const counts = useMemo(() => state.cashCounts.filter((count) => count.boxId === boxId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state.cashCounts, boxId]);
  const latestCount = counts[0];
  const cupClose = useMemo(() => boxId ? getCashCloseSummary(state, boxId, closeDate, "CUP") : null, [state, boxId, closeDate]);
  const usdClose = useMemo(() => boxId ? getCashCloseSummary(state, boxId, closeDate, "USD") : null, [state, boxId, closeDate]);

  async function toggleActive() {
    if (!selectedBox) return;
    try {
      await actions.setCashBoxActive(selectedBox.id, !selectedBox.active);
      toast.success(selectedBox.active ? "Caja desactivada." : "Caja activada.");
      if (selectedBox.active) {
        const next = activeBoxes.find((box) => box.id !== selectedBox.id);
        if (next) setBoxId(next.id);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }
  async function makeDefault() {
    if (!selectedBox) return;
    try {
      await actions.setDefaultCashBox(selectedBox.id);
      toast.success("Caja predeterminada actualizada.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Caja" description="Controla el efectivo por caja y moneda, registra movimientos manuales y realiza arqueos.">
        <CashBoxDialog><Button variant="outline"><Plus /> Nueva caja</Button></CashBoxDialog>
        {selectedBox ? <CashMovementDialog boxId={boxId}><Button><Plus /> Movimiento</Button></CashMovementDialog> : null}
      </PageHeader>
      <Card className="shadow-xs">
        <CardContent className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Caja seleccionada</p>
            <Select value={boxId} onValueChange={setBoxId}>
              <SelectTrigger className="mt-1 max-w-md"><SelectValue placeholder="Selecciona una caja" /></SelectTrigger>
              <SelectContent>
                {state.cashBoxes.map((box) => <SelectItem key={box.id} value={box.id}>{box.name}{box.isDefault ? " · Predeterminada" : ""}{!box.active ? " · Inactiva" : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {selectedBox ? <div className="flex flex-wrap gap-2">
            {selectedBox.isDefault ? <Badge><Star className="mr-1 h-3 w-3" /> Predeterminada</Badge> : <Button size="sm" variant="outline" onClick={() => void makeDefault()}>Hacer predeterminada</Button>}
            <Button size="sm" variant="outline" disabled={selectedBox.isDefault || activeBoxes.length <= 1} onClick={() => void toggleActive()}>{selectedBox.active ? "Desactivar" : "Activar"}</Button>
          </div> : null}
        </CardContent>
      </Card>
      {selectedBox ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
            <StatCard title="Saldo disponible · CUP" value={formatMoney(cupBalance, "CUP")} description="Saldo contable de esta caja" icon={Wallet} tone={cupBalance < 0 ? "warning" : "success"} />
            <StatCard title="Saldo disponible · USD" value={formatMoney(usdBalance, "USD")} description="Saldo contable de esta caja" icon={CircleDollarSign} tone={usdBalance < 0 ? "warning" : "success"} />
            <StatCard title="Movimientos" value={String(movements.length)} description="Historial de esta caja" icon={Banknote} />
            <StatCard title="Último arqueo" value={latestCount ? formatDate(latestCount.date) : "Sin arqueos"} description={latestCount ? `Diferencia: ${formatMoney(latestCount.difference, latestCount.currency)}` : "Aún no se ha contado efectivo"} icon={CheckCircle2} />
          </div>
          <section className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div><h2 className="text-lg font-semibold">Pre-cierre diario</h2><p className="text-sm text-muted-foreground">Conciliación calculada; no registra ajustes ni altera el saldo.</p></div>
              <div className="w-full sm:w-48"><label htmlFor="cash-close-date" className="mb-1 block text-xs font-medium text-muted-foreground">Fecha de operación</label><input id="cash-close-date" type="date" value={closeDate} onChange={(event) => setCloseDate(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm" /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[cupClose, usdClose].map((summary) => summary ? <Card key={summary.currency} className="shadow-none"><CardContent className="space-y-2 p-3">
                <div className="flex items-center justify-between"><p className="font-semibold">{summary.currency}</p><Badge variant={summary.difference === null ? "secondary" : summary.difference === 0 ? "default" : "destructive"}>{summary.difference === null ? "Pendiente de arqueo" : summary.difference === 0 ? "Conciliado" : "Diferencia"}</Badge></div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <span className="text-muted-foreground">Saldo inicial</span><span className="text-right font-medium">{formatMoney(summary.openingBalance, summary.currency)}</span>
                  <span className="text-muted-foreground">Entradas</span><span className="text-right font-medium text-success">{formatMoney(summary.inflows, summary.currency)}</span>
                  <span className="text-muted-foreground">Salidas</span><span className="text-right font-medium">{formatMoney(summary.outflows, summary.currency)}</span>
                  <span className="font-semibold">Saldo esperado</span><span className="text-right font-semibold">{formatMoney(summary.expectedClosing, summary.currency)}</span>
                  <span className="text-muted-foreground">Efectivo contado</span><span className="text-right font-medium">{summary.physicalAmount === null ? "Sin arqueo" : formatMoney(summary.physicalAmount, summary.currency)}</span>
                  <span className="text-muted-foreground">Diferencia</span><span className="text-right font-semibold">{summary.difference === null ? "—" : formatMoney(summary.difference, summary.currency)}</span>
                </div>
                <p className="text-xs text-muted-foreground">{summary.movementCount} movimientos contabilizados</p>
              </CardContent></Card> : null)}
            </div>
            <CashCountDialog boxId={boxId}><Button variant="outline">Realizar arqueo de esta caja</Button></CashCountDialog>
          </section>
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">Movimientos de caja</h2><span className="text-xs text-muted-foreground">{selectedBox.name}</span></div>
            {movements.length ? (
              <>
                <div className="grid gap-2 md:hidden">
                  {movements.map((movement) => <article key={movement.id} className="rounded-lg border bg-card p-3">
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-medium">{movement.description}</p><p className="text-xs text-muted-foreground">{formatDateTime(movement.createdAt)} · {movement.createdBy}</p></div><Badge variant={movement.direction === "entrada" ? "default" : "secondary"}>{movement.direction === "entrada" ? "Entrada" : "Salida"}</Badge></div>
                    <div className="mt-2 flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{movementTypeLabels[movement.type]}</span><span className={movement.direction === "entrada" ? "font-semibold text-success" : "font-semibold"}>{movement.direction === "entrada" ? "+" : "−"}{formatMoney(movement.amount, movement.currency)}</span></div>
                  </article>)}
                </div>
                <div className="hidden md:block">
                  <TableShell>
                    <table className="w-full min-w-[820px] text-sm">
                      <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Movimiento</th><th className="px-4 py-3">Descripción</th><th className="px-4 py-3">Usuario</th><th className="px-4 py-3 text-right">Importe</th></tr></thead>
                      <tbody>{movements.map((movement) => <tr key={movement.id} className="border-t"><td className="px-4 py-3 whitespace-nowrap">{formatDate(movement.date)}</td><td className="px-4 py-3">{movementTypeLabels[movement.type]}<p className="text-xs text-muted-foreground">{movement.direction === "entrada" ? "Entrada" : "Salida"}</p></td><td className="px-4 py-3">{movement.description}</td><td className="px-4 py-3 text-muted-foreground">{movement.createdBy}</td><td className={movement.direction === "entrada" ? "px-4 py-3 text-right font-semibold text-success" : "px-4 py-3 text-right font-semibold"}>{movement.direction === "entrada" ? "+" : "−"}{formatMoney(movement.amount, movement.currency)}</td></tr>)}</tbody>
                    </table>
                  </TableShell>
                </div>
              </>
            ) : <EmptyState title="Sin movimientos" description="Los cobros de ventas, abonos, pagos y gastos aparecerán aquí automáticamente. También puedes registrar una apertura o un movimiento manual." action={<CashMovementDialog boxId={boxId}><Button><Plus /> Registrar movimiento</Button></CashMovementDialog>} />}
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Arqueos recientes</h2>
            {counts.length ? <TableShell><table className="w-full min-w-[650px] text-sm"><thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Moneda</th><th className="px-4 py-3 text-right">Saldo contable</th><th className="px-4 py-3 text-right">Efectivo físico</th><th className="px-4 py-3 text-right">Diferencia</th></tr></thead><tbody>{counts.map((count) => <tr key={count.id} className="border-t"><td className="px-4 py-3">{formatDate(count.date)}</td><td className="px-4 py-3">{count.currency}</td><td className="px-4 py-3 text-right">{formatMoney(count.expectedAmount, count.currency)}</td><td className="px-4 py-3 text-right">{formatMoney(count.physicalAmount, count.currency)}</td><td className={count.difference < 0 ? "px-4 py-3 text-right font-semibold text-destructive" : "px-4 py-3 text-right font-semibold"}>{formatMoney(count.difference, count.currency)}</td></tr>)}</tbody></table></TableShell> : <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">No hay arqueos registrados para esta caja.</p>}
          </section>
        </>
      ) : <EmptyState title="No hay cajas disponibles" description="Crea una caja para comenzar a registrar cobros y movimientos." action={<CashBoxDialog><Button><Plus /> Crear caja</Button></CashBoxDialog>} />}
    </div>
  );
}

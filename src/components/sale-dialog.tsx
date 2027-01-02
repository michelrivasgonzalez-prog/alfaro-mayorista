/* eslint-disable prettier/prettier -- JSX is kept compact here; formatting is validated by TypeScript and build. */
import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Banknote, Plus, Search, ShoppingCart, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, StatCard, TableShell, getErrorMessage } from "@/components/common";
import { formatDate, formatMoney, formatNumber, todayISO } from "@/lib/format";
import { useBusiness } from "@/lib/store";
import type { Currency, SaleType } from "@/lib/types";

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
      .filter((sale) => !query || sale.clientName.toLocaleLowerCase("es").includes(query) || sale.id.toLocaleLowerCase("es").includes(query) || sale.lines.some((line) => line.presentation.toLocaleLowerCase("es").includes(query)))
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
                  </div>
                  <Badge variant="outline">{sale.type === "mayorista" ? "Mayorista" : "Detalle"}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-2 text-sm">
                  <div><p className="text-xs text-muted-foreground">Total</p><p className="font-semibold">{formatMoney(sale.total, sale.currency)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Cobrado</p><p className="font-medium">{formatMoney(sale.paidAmount, sale.currency)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Saldo</p><p className={sale.balance > 0 ? "font-semibold text-destructive" : "font-medium"}>{formatMoney(sale.balance, sale.currency)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Artículos</p><p className="font-medium">{sale.lines.length}</p></div>
                </div>
              </article>
            ))}
          </div>
          <div className="hidden md:block">
            <TableShell>
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Venta / cliente</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Cobrado</th><th className="px-4 py-3 text-right">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map((sale) => (
                    <tr key={sale.id} className="border-t">
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(sale.date)}</td>
                      <td className="px-4 py-3"><p className="font-medium">{sale.clientName}</p><p className="text-xs text-muted-foreground">{sale.id.slice(-8)} · {sale.lines.length} artículo(s)</p></td>
                      <td className="px-4 py-3"><Badge variant="outline">{sale.type === "mayorista" ? "Mayorista" : "Detalle"}</Badge></td>
                      <td className="px-4 py-3 text-right font-medium">{formatMoney(sale.total, sale.currency)}</td>
                      <td className="px-4 py-3 text-right">{formatMoney(sale.paidAmount, sale.currency)}</td>
                      <td className={sale.balance > 0 ? "px-4 py-3 text-right font-semibold text-destructive" : "px-4 py-3 text-right"}>{formatMoney(sale.balance, sale.currency)}</td>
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
      <SaleDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

interface SaleLineForm {
  key: string;
  productId: string;
  quantity: string;
  unitPrice: string;
}
const CASH_DENOMINATIONS = [20000, 10000, 5000, 2000, 1000, 500, 200, 100] as const;
function emptySaleLine(): SaleLineForm {
  return { key: crypto.randomUUID(), productId: "", quantity: "1", unitPrice: "" };
}
function defaultUnitPrice(product: { priceWholesaleCUP: number; priceRetailCUP: number | null }, type: SaleType, currency: Currency, rate: number): number {
  const cupPrice = type === "mayorista" ? product.priceWholesaleCUP : product.priceRetailCUP ?? product.priceWholesaleCUP;
  return currency === "CUP" ? cupPrice : rate > 0 ? cupPrice / rate : 0;
}

export function SaleDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, actions, currentUser } = useBusiness();
  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState<SaleType>("mayorista");
  const [clientId, setClientId] = useState("__default");
  const [currency, setCurrency] = useState<Currency>("CUP");
  const [boxId, setBoxId] = useState(state.cashBoxes.find((box) => box.isDefault && box.active)?.id ?? state.cashBoxes.find((box) => box.active)?.id ?? "");
  const [lines, setLines] = useState<SaleLineForm[]>([emptySaleLine()]);
  const [discount, setDiscount] = useState("0");
  const [bills, setBills] = useState<Record<string, string>>({});
  const [usdPaid, setUsdPaid] = useState("");
  const [saving, setSaving] = useState(false);
  const activeProducts = state.products.filter((product) => product.active);
  const selectedClient = state.clients.find((client) => client.id === clientId);
  const subtotal = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
  const discountValue = Number(discount) || 0;
  const total = Math.max(0, Math.round((subtotal - discountValue + Number.EPSILON) * 100) / 100);
  const cashReceived = CASH_DENOMINATIONS.reduce((sum, denomination) => sum + denomination * (Number(bills[String(denomination)]) || 0), 0);
  const paidAmount = currency === "CUP" ? Math.min(cashReceived, total) : Math.min(Number(usdPaid) || 0, total);
  const change = currency === "CUP" ? Math.max(0, cashReceived - total) : 0;
  const creditAllowed = type === "mayorista" && selectedClient?.type === "mayorista";
  const validCashBox = state.cashBoxes.some((box) => box.id === boxId && box.active);
  const rateMissing = currency === "USD" && state.currentRate <= 0;

  function reprice(nextType: SaleType, nextCurrency: Currency) {
    setLines((current) => current.map((line) => {
      const product = activeProducts.find((item) => item.id === line.productId);
      return product ? { ...line, unitPrice: String(defaultUnitPrice(product, nextType, nextCurrency, state.currentRate)) } : line;
    }));
  }
  function updateLine(key: string, patch: Partial<SaleLineForm>) {
    setLines((current) => current.map((line) => line.key === key ? { ...line, ...patch } : line));
  }
  function addLine() {
    setLines((current) => [...current, emptySaleLine()]);
  }
  function changeProduct(key: string, productId: string) {
    const product = activeProducts.find((item) => item.id === productId);
    updateLine(key, { productId, unitPrice: product ? String(defaultUnitPrice(product, type, currency, state.currentRate)) : "" });
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validCashBox) { toast.error("Selecciona una caja activa."); return; }
    if (rateMissing) { toast.error("Configura la tasa USD→CUP antes de vender en USD."); return; }
    const normalizedLines = lines.map((line) => ({ productId: line.productId, quantity: Number(line.quantity), unitPrice: Number(line.unitPrice) }));
    if (normalizedLines.some((line) => !line.productId || !Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.unitPrice) || line.unitPrice < 0)) {
      toast.error("Completa correctamente los productos, cantidades y precios."); return;
    }
    if (paidAmount < total && !creditAllowed) {
      toast.error("El crédito solo está disponible para clientes mayoristas registrados. Completa el cobro."); return;
    }
    setSaving(true);
    try {
      await actions.createSale({
        date, type, clientId: clientId === "__default" ? null : clientId, currency,
        paidAmount, discount: discountValue, boxId, orderId: null, createdBy: currentUser,
        lines: normalizedLines,
      });
      toast.success("Venta registrada. Inventario y caja actualizados.");
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !saving) onClose(); }}>
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Nueva venta</DialogTitle>
          <DialogDescription>Al confirmar se descuenta el inventario y el cobro entra en la caja seleccionada. El saldo solo puede quedar pendiente para un mayorista registrado.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2"><Label>Tipo de venta</Label><Select value={type} onValueChange={(value) => { const next = value as SaleType; setType(next); reprice(next, currency); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="mayorista">Mayorista</SelectItem><SelectItem value="detalle">Al detalle</SelectItem></SelectContent></Select></div>
            <div className="space-y-2"><Label>Cliente</Label><Select value={clientId} onValueChange={setClientId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__default">Cliente predeterminado</SelectItem>{state.clients.map((client) => <SelectItem key={client.id} value={client.id}>{client.name} · {client.type}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label>Moneda</Label><Select value={currency} onValueChange={(value) => { const next = value as Currency; setCurrency(next); reprice(type, next); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="CUP">CUP</SelectItem><SelectItem value="USD">USD</SelectItem></SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="sale-date">Fecha</Label><Input id="sale-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></div>
            <div className="space-y-2 sm:col-span-2"><Label>Caja de cobro</Label><Select value={boxId} onValueChange={setBoxId}><SelectTrigger><SelectValue placeholder="Selecciona caja" /></SelectTrigger><SelectContent>{state.cashBoxes.filter((box) => box.active).map((box) => <SelectItem key={box.id} value={box.id}>{box.name}{box.isDefault ? " · Predeterminada" : ""}</SelectItem>)}</SelectContent></Select></div>
            {currency === "USD" ? <div className="flex items-end text-xs text-muted-foreground lg:col-span-2">Tasa vigente: {formatNumber(state.currentRate, 4)} CUP/USD. Los precios se convierten desde la tarifa CUP y puedes ajustarlos.</div> : null}
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between"><h3 className="font-semibold">Productos</h3><Button type="button" variant="outline" size="sm" onClick={addLine}><Plus /> Añadir producto</Button></div>
            {lines.map((line) => {
              const product = activeProducts.find((item) => item.id === line.productId);
              const usedElsewhere = new Set(lines.filter((item) => item.key !== line.key).map((item) => item.productId));
              return <div key={line.key} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_110px_130px_130px_auto] sm:items-end">
                <div className="space-y-2"><Label>Producto</Label><Select value={line.productId} onValueChange={(value) => changeProduct(line.key, value)}><SelectTrigger><SelectValue placeholder="Selecciona producto" /></SelectTrigger><SelectContent>{activeProducts.filter((item) => !usedElsewhere.has(item.id)).map((item) => <SelectItem key={item.id} value={item.id}>{item.name} · {item.presentation} · stock {formatNumber(item.stockPresentations)}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>Cantidad</Label><Input type="number" min="0.000001" step={product?.allowFraction ? "0.01" : "1"} value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} /></div>
                <div className="space-y-2"><Label>Precio ({currency})</Label><Input type="number" min="0" step="0.01" value={line.unitPrice} onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })} /></div>
                <div className="space-y-2"><Label>Importe</Label><div className="flex h-9 items-center rounded-md bg-muted px-3 text-sm font-semibold">{formatMoney((Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), currency)}</div></div>
                <Button type="button" variant="ghost" size="sm" disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}>Quitar</Button>
                {product ? <p className="text-xs text-muted-foreground sm:col-span-5">Disponible: {formatNumber(product.stockPresentations)} {product.presentation}(s) · equivalencia {formatNumber(product.unitsPerPresentation, 6)} {product.baseUnit} por presentación</p> : null}
              </div>;
            })}
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <div className="space-y-3">
              <div className="space-y-2"><Label htmlFor="sale-discount">Descuento ({currency})</Label><Input id="sale-discount" type="number" min="0" max={subtotal} step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)} /></div>
              <div className="rounded-lg border p-3">
                <h3 className="font-semibold">Cobro recibido ({currency})</h3>
                {currency === "CUP" ? <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CASH_DENOMINATIONS.map((denomination) => <div key={denomination} className="space-y-1"><Label className="text-xs">{formatNumber(denomination)} CUP</Label><Input aria-label={`Cantidad de billetes de ${denomination} CUP`} type="number" min="0" step="1" inputMode="numeric" placeholder="0" value={bills[String(denomination)] ?? ""} onChange={(event) => setBills((current) => ({ ...current, [String(denomination)]: event.target.value }))} /></div>)}
                </div> : <div className="mt-3 space-y-2"><Label htmlFor="sale-usd-paid">Importe recibido en USD</Label><Input id="sale-usd-paid" type="number" min="0" max={total} step="0.01" value={usdPaid} onChange={(event) => setUsdPaid(event.target.value)} /></div>}
                <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm"><span className="text-muted-foreground">Total recibido: {formatMoney(currency === "CUP" ? cashReceived : Number(usdPaid) || 0, currency)}</span><strong>Aplicado a la venta: {formatMoney(paidAmount, currency)}</strong></div>
                {change > 0 ? <p className="mt-1 text-sm text-muted-foreground">Cambio a devolver: {formatMoney(change, currency)}</p> : null}
                {paidAmount < total ? <p className="mt-1 text-xs text-muted-foreground">{creditAllowed ? `Quedará pendiente ${formatMoney(total - paidAmount, currency)} en la cuenta del mayorista.` : "Para este tipo de venta se exige el pago completo."}</p> : null}
              </div>
            </div>
            <div className="rounded-xl bg-muted/60 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Resumen de venta</p>
              <div className="mt-3 flex justify-between text-sm"><span>Subtotal</span><span>{formatMoney(subtotal, currency)}</span></div>
              <div className="mt-2 flex justify-between text-sm"><span>Descuento</span><span>−{formatMoney(discountValue, currency)}</span></div>
              <div className="mt-3 border-t pt-3"><div className="flex items-center justify-between gap-2"><span className="font-semibold">Total</span><span className="text-xl font-bold">{formatMoney(total, currency)}</span></div></div>
              <p className="mt-3 text-xs text-muted-foreground">Costo estimado: {formatMoney(lines.reduce((sum, line) => { const product = state.products.find((item) => item.id === line.productId); return sum + (Number(line.quantity) || 0) * (product?.averageCostCUP ?? 0); }, 0), "CUP")}</p>
            </div>
          </div>
          {rateMissing ? <p className="text-sm text-destructive">No hay una tasa USD→CUP configurada. Configúrala antes de registrar ventas en USD.</p> : null}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving || !lines.some((line) => line.productId) || rateMissing || !validCashBox}>{saving ? "Registrando…" : "Confirmar venta"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

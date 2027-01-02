/* eslint-disable prettier/prettier -- Keep the order workflow compact and mobile-first. */
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { ClipboardList, PackageCheck, Plus, Truck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, StatCard, getErrorMessage } from "@/components/common";
import { formatDate, formatMoney, formatNumber, todayISO } from "@/lib/format";
import { getAvailableStock, getOrderRemaining, getReservedQuantity } from "@/lib/business";
import { useBusiness } from "@/lib/store";
import type { Currency, Order, SaleType } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/pedidos")({ component: OrdersPage });

function OrdersPage() {
  const { state, actions, currentUser } = useBusiness();
  const [creating, setCreating] = useState(false);
  const [delivering, setDelivering] = useState<Order | null>(null);
  const orders = useMemo(() => [...state.orders].sort((a,b) => b.createdAt.localeCompare(a.createdAt)), [state.orders]);
  const reserved = orders.filter((o) => o.status === "confirmado" || o.status === "parcial").length;
  async function status(order: Order, next: "confirmado" | "cancelado") {
    try { await actions.updateOrderStatus(order.id, next); toast.success(next === "confirmado" ? "Pedido confirmado; existencias reservadas." : "Pedido cancelado; reserva pendiente liberada."); }
    catch (error) { toast.error(getErrorMessage(error)); }
  }
  return <div className="space-y-6">
    <PageHeader title="Pedidos" description="Los pedidos pendientes no reservan. Al confirmar se reserva disponibilidad; al entregar se descuenta inventario físico.">
      <Button onClick={() => setCreating(true)}><Plus /> Nuevo pedido</Button>
    </PageHeader>
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
      <StatCard title="Total pedidos" value={String(orders.length)} icon={ClipboardList} />
      <StatCard title="Pendientes" value={String(orders.filter(o => o.status === "pendiente").length)} icon={ClipboardList} />
      <StatCard title="Con reserva activa" value={String(reserved)} icon={PackageCheck} />
      <StatCard title="Productos reservados" value={String(state.products.filter(p => getReservedQuantity(state,p.id)>0).length)} icon={Truck} />
    </div>
    {orders.length ? <div className="space-y-3">{orders.map(order => <Card key={order.id}><CardContent className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{order.clientName}</h2><Badge variant={order.status === "cancelado" ? "destructive" : "outline"}>{order.status}</Badge></div><p className="text-xs text-muted-foreground">{formatDate(order.date)} · {order.id.slice(-8)} · {order.currency} · {order.saleType}</p></div>
      <div className="flex flex-wrap gap-2">
        {order.status === "pendiente" ? <Button size="sm" onClick={() => void status(order,"confirmado")}>Confirmar y reservar</Button> : null}
        {order.status === "confirmado" || order.status === "parcial" ? <Button size="sm" onClick={() => setDelivering(order)}>Registrar entrega</Button> : null}
        {order.status !== "entregado" && order.status !== "cancelado" ? <Button size="sm" variant="outline" onClick={() => void status(order,"cancelado")}>Cancelar</Button> : null}
      </div></div>
      <div className="grid gap-2 sm:grid-cols-2">{order.lines.map(line => { const product=state.products.find(p=>p.id===line.productId); const remaining=getOrderRemaining(order,line.productId); return <div key={line.productId} className="rounded-lg bg-muted/40 p-3 text-sm"><p className="font-medium">{product?.name ?? "Producto"} · {product?.presentation ?? ""}</p><p className="mt-1 text-xs text-muted-foreground">Solicitado {formatNumber(line.quantity)} · Entregado {formatNumber(line.deliveredQuantity)} · Pendiente {formatNumber(remaining)}</p>{order.status==="confirmado"||order.status==="parcial" ? <p className="mt-1 text-xs font-medium">Reservado {formatNumber(remaining)} · Disponible general {formatNumber(getAvailableStock(state,line.productId))}</p> : null}</div>; })}</div>
      {order.notes ? <p className="text-sm text-muted-foreground">{order.notes}</p> : null}
      <p className="border-t pt-2 text-xs text-muted-foreground">Creado por {order.createdBy} · {order.saleIds.length} venta(s) asociada(s)</p>
    </CardContent></Card>)}</div> : <EmptyState title="Todavía no hay pedidos" description="Crea un pedido. Permanecerá pendiente y no reservará inventario hasta confirmarlo." action={<Button onClick={() => setCreating(true)}><Plus /> Nuevo pedido</Button>} />}
    <CreateOrderDialog open={creating} onClose={() => setCreating(false)} />
    {delivering ? <DeliverOrderDialog key={delivering.id} order={delivering} onClose={() => setDelivering(null)} /> : null}
  </div>;
}

interface LineDraft { key: string; productId: string; quantity: string; unitPrice: string }
function CreateOrderDialog({open,onClose}:{open:boolean;onClose:()=>void}) {
  const {state,actions,currentUser}=useBusiness();
  const [date,setDate]=useState(todayISO()); const [clientId,setClientId]=useState("__default"); const [clientName,setClientName]=useState(""); const [type,setType]=useState<SaleType>("mayorista"); const [currency,setCurrency]=useState<Currency>("CUP"); const [notes,setNotes]=useState(""); const [saving,setSaving]=useState(false);
  const [lines,setLines]=useState<LineDraft[]>([{key:crypto.randomUUID(),productId:"",quantity:"1",unitPrice:""}]);
  const products=state.products.filter(p=>p.active);
  function patch(key:string,values:Partial<LineDraft>){setLines(current=>current.map(line=>line.key===key?{...line,...values}:line));}
  function choose(key:string,id:string){const p=products.find(item=>item.id===id);const cup=p?(type==="mayorista"?p.priceWholesaleCUP:p.priceRetailCUP??p.priceWholesaleCUP):0;patch(key,{productId:id,unitPrice:String(currency==="CUP"?cup:state.currentRate>0?cup/state.currentRate:0)});}
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const client=state.clients.find(c=>c.id===clientId);const normalized=lines.map(l=>({productId:l.productId,quantity:Number(l.quantity),unitPrice:Number(l.unitPrice)}));if(!client&& !clientName.trim()){toast.error("Escribe el nombre del cliente.");return;}if(normalized.some(l=>!l.productId||!Number.isFinite(l.quantity)||l.quantity<=0||!Number.isFinite(l.unitPrice)||l.unitPrice<0)){toast.error("Revisa productos, cantidades y precios.");return;}if(currency==="USD"&&state.currentRate<=0){toast.error("Configura la tasa USD→CUP.");return;}setSaving(true);try{await actions.createOrder({date,clientId:clientId==="__default"?null:clientId,clientName:client?.name??clientName,saleType:type,currency,notes,createdBy:currentUser,lines:normalized});toast.success("Pedido creado pendiente; no se reservó inventario.");onClose();}catch(error){toast.error(getErrorMessage(error));}finally{setSaving(false);}}
  return <Dialog open={open} onOpenChange={v=>{if(!v&&!saving)onClose();}}><DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>Nuevo pedido</DialogTitle><DialogDescription>Las existencias se reservan solamente después de confirmar.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label>Cliente registrado</Label><Select value={clientId} onValueChange={setClientId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__default">No registrado</SelectItem>{state.clients.map(c=><SelectItem key={c.id} value={c.id}>{c.name} · {c.type}</SelectItem>)}</SelectContent></Select></div>{clientId==="__default"?<div className="space-y-1"><Label>Nombre del cliente</Label><Input value={clientName} onChange={e=>setClientName(e.target.value)} /></div>:null}<div className="space-y-1"><Label>Tipo de venta</Label><Select value={type} onValueChange={v=>setType(v as SaleType)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="mayorista">Mayorista</SelectItem><SelectItem value="detalle">Al detalle</SelectItem></SelectContent></Select></div><div className="space-y-1"><Label>Moneda</Label><Select value={currency} onValueChange={v=>setCurrency(v as Currency)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="CUP">CUP</SelectItem><SelectItem value="USD">USD</SelectItem></SelectContent></Select></div><div className="space-y-1"><Label>Fecha</Label><Input type="date" value={date} onChange={e=>setDate(e.target.value)} /></div></div>
    <div className="space-y-2"><div className="flex items-center justify-between"><Label>Productos</Label><Button type="button" size="sm" variant="outline" onClick={()=>setLines(current=>[...current,{key:crypto.randomUUID(),productId:"",quantity:"1",unitPrice:""}])}><Plus /> Añadir</Button></div>
    {lines.map(line=><div key={line.key} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_100px_120px_auto] sm:items-end"><div className="space-y-1"><Label>Producto</Label><Select value={line.productId} onValueChange={v=>choose(line.key,v)}><SelectTrigger><SelectValue placeholder="Selecciona" /></SelectTrigger><SelectContent>{products.map(p=><SelectItem key={p.id} value={p.id}>{p.name} · {p.presentation} · disponible {formatNumber(getAvailableStock(state,p.id))}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Cantidad</Label><Input type="number" min="0.000001" step="0.01" value={line.quantity} onChange={e=>patch(line.key,{quantity:e.target.value})} /></div><div className="space-y-1"><Label>Precio ({currency})</Label><Input type="number" min="0" step="0.01" value={line.unitPrice} onChange={e=>patch(line.key,{unitPrice:e.target.value})} /></div><Button type="button" variant="ghost" size="sm" disabled={lines.length===1} onClick={()=>setLines(current=>current.filter(x=>x.key!==line.key))}>Quitar</Button></div>)}</div>
    <div className="space-y-1"><Label>Notas</Label><Input value={notes} onChange={e=>setNotes(e.target.value)} /></div><DialogFooter><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cerrar</Button><Button type="submit" disabled={saving}>{saving?"Guardando…":"Crear pedido"}</Button></DialogFooter>
  </form></DialogContent></Dialog>;
}

function DeliverOrderDialog({order,onClose}:{order:Order;onClose:()=>void}) {
  const {state,actions,currentUser}=useBusiness(); const [date,setDate]=useState(todayISO()); const [boxId,setBoxId]=useState(state.cashBoxes.find(b=>b.isDefault&&b.active)?.id??state.cashBoxes.find(b=>b.active)?.id??""); const [paid,setPaid]=useState(""); const [discount,setDiscount]=useState("0"); const [saving,setSaving]=useState(false);
  const [quantities,setQuantities]=useState<Record<string,string>>(()=>Object.fromEntries(order.lines.map(l=>[l.productId,String(getOrderRemaining(order,l.productId))])));
  const selected=order.lines.map(l=>({...l,qty:Number(quantities[l.productId])||0})).filter(l=>l.qty>0);const subtotal=selected.reduce((s,l)=>s+l.qty*l.unitPrice,0);const total=Math.max(0,subtotal-(Number(discount)||0));const credit=order.saleType==="mayorista"&&Boolean(order.clientId&&state.clients.some(c=>c.id===order.clientId&&c.type==="mayorista"));
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const amount=Number(paid)||0;if(!selected.length){toast.error("Indica cantidades a entregar.");return;}if(!state.cashBoxes.some(b=>b.id===boxId&&b.active)){toast.error("Selecciona una caja activa.");return;}if(amount<0||amount>total||(!credit&&amount<total)){toast.error("Revisa el cobro; esta venta debe pagarse completamente.");return;}setSaving(true);try{await actions.deliverOrder({orderId:order.id,quantities:Object.fromEntries(selected.map(l=>[l.productId,l.qty])),paidAmount:amount,discount:Number(discount)||0,boxId,date,createdBy:currentUser});toast.success("Entrega registrada como venta; inventario y reserva actualizados.");onClose();}catch(error){toast.error(getErrorMessage(error));}finally{setSaving(false);}}
  return <Dialog open onOpenChange={v=>{if(!v&&!saving)onClose();}}><DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Entregar pedido · {order.clientName}</DialogTitle><DialogDescription>La cantidad entregada pasa a salida física y deja de estar reservada.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4">
    {order.lines.map(line=>{const p=state.products.find(x=>x.id===line.productId);const remaining=getOrderRemaining(order,line.productId);return <div key={line.productId} className="grid grid-cols-[1fr_110px] items-end gap-2 rounded-lg border p-3"><div><p className="font-medium">{p?.name??"Producto"} · {p?.presentation??""}</p><p className="text-xs text-muted-foreground">Pendiente: {formatNumber(remaining)}</p></div><div className="space-y-1"><Label>Entregar</Label><Input type="number" min="0" max={remaining} step={p?.allowFraction?"0.01":"1"} value={quantities[line.productId]??"0"} onChange={e=>setQuantities(current=>({...current,[line.productId]:e.target.value}))} /></div></div>;})}
    <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label>Fecha</Label><Input type="date" value={date} onChange={e=>setDate(e.target.value)} /></div><div className="space-y-1"><Label>Caja</Label><Select value={boxId} onValueChange={setBoxId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{state.cashBoxes.filter(b=>b.active).map(b=><SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Descuento ({order.currency})</Label><Input type="number" min="0" max={subtotal} value={discount} onChange={e=>setDiscount(e.target.value)} /></div><div className="space-y-1"><Label>Cobrado ({order.currency})</Label><Input type="number" min="0" max={total} value={paid} onChange={e=>setPaid(e.target.value)} /></div></div>
    <div className="rounded-lg bg-muted p-3 text-sm"><div className="flex justify-between"><span>Total entrega</span><strong>{formatMoney(total,order.currency)}</strong></div><p className="mt-1 text-xs text-muted-foreground">{credit?"Se permite crédito a este mayorista registrado.":"La entrega al detalle debe cobrarse completa."}</p></div>
    <DialogFooter><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cerrar</Button><Button type="submit" disabled={saving}>{saving?"Registrando…":"Confirmar entrega"}</Button></DialogFooter>
  </form></DialogContent></Dialog>;
}

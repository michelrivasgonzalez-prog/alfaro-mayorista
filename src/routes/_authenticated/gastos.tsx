/* eslint-disable prettier/prettier -- Keep the expense workflow compact. */
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { Plus, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, StatCard, getErrorMessage } from "@/components/common";
import { formatDate, formatMoney, todayISO } from "@/lib/format";
import { getCashBalance } from "@/lib/business";
import { useBusiness } from "@/lib/store";
import type { Currency } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/gastos")({ component: ExpensesPage });

function ExpensesPage() {
  const {state}=useBusiness(); const [open,setOpen]=useState(false);
  const expenses=useMemo(()=>[...state.expenses].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),[state.expenses]);
  const cup=expenses.filter(e=>e.currency==="CUP").reduce((s,e)=>s+e.amount,0);
  const usd=expenses.filter(e=>e.currency==="USD").reduce((s,e)=>s+e.amount,0);
  const cupEquivalent=expenses.reduce((s,e)=>s+e.amountCUP,0);
  return <div className="space-y-6">
    <PageHeader title="Gastos" description="Registra gastos operativos vinculados a una caja. Cada salida debe estar respaldada por saldo disponible."><Button onClick={()=>setOpen(true)}><Plus /> Registrar gasto</Button></PageHeader>
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3"><StatCard title="Gastos en CUP" value={formatMoney(cup,"CUP")} icon={ReceiptText}/><StatCard title="Gastos en USD" value={formatMoney(usd,"USD")} icon={ReceiptText}/><StatCard title="Equivalente en CUP" value={formatMoney(cupEquivalent,"CUP")} description="Con la tasa fijada en cada gasto" icon={ReceiptText}/></div>
    {expenses.length?<div className="space-y-3">{expenses.map(expense=><Card key={expense.id}><CardContent className="flex flex-wrap items-start justify-between gap-3 p-4"><div className="min-w-0"><p className="font-semibold">{expense.description}</p><p className="text-xs text-muted-foreground">{formatDate(expense.date)} · {expense.category} · {state.cashBoxes.find(b=>b.id===expense.boxId)?.name??"Caja"} · {expense.createdBy}</p></div><div className="text-right"><p className="font-semibold">{formatMoney(expense.amount,expense.currency)}</p><p className="text-xs text-muted-foreground">{formatMoney(expense.amountCUP,"CUP")} equivalente</p></div></CardContent></Card>)}</div>:<EmptyState title="Todavía no hay gastos" description="Registra el primer gasto operativo para que aparezca en los reportes." action={<Button onClick={()=>setOpen(true)}><Plus /> Registrar gasto</Button>}/>}
    <ExpenseDialog open={open} onClose={()=>setOpen(false)}/>
  </div>;
}

function ExpenseDialog({open,onClose}:{open:boolean;onClose:()=>void}) {
  const {state,actions,currentUser}=useBusiness();
  const [date,setDate]=useState(todayISO());const [category,setCategory]=useState("General");const [description,setDescription]=useState("");const [currency,setCurrency]=useState<Currency>("CUP");const [amount,setAmount]=useState("");const [boxId,setBoxId]=useState(state.cashBoxes.find(b=>b.isDefault&&b.active)?.id??state.cashBoxes.find(b=>b.active)?.id??"");const [saving,setSaving]=useState(false);
  const balance=getCashBalance(state,currency,boxId);const numeric=Number(amount);
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!description.trim()||!Number.isFinite(numeric)||numeric<=0){toast.error("Completa la descripción y un importe válido.");return;}if(currency==="USD"&&state.currentRate<=0){toast.error("Configura la tasa USD→CUP.");return;}if(numeric>balance){toast.error("El gasto supera el saldo disponible de la caja.");return;}setSaving(true);try{await actions.registerExpense({date,category,description,currency,amount:numeric,boxId,createdBy:currentUser});toast.success("Gasto registrado y descontado de caja.");onClose();}catch(error){toast.error(getErrorMessage(error));}finally{setSaving(false);}}
  return <Dialog open={open} onOpenChange={v=>{if(!v&&!saving)onClose();}}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Registrar gasto</DialogTitle><DialogDescription>La salida se registra en la caja seleccionada. No se permite gastar más efectivo del disponible.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4">
    <div className="space-y-1"><Label>Descripción</Label><Input value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ej. Transporte, electricidad…" required/></div>
    <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label>Categoría</Label><Input value={category} onChange={e=>setCategory(e.target.value)} placeholder="General"/></div><div className="space-y-1"><Label>Fecha</Label><Input type="date" value={date} onChange={e=>setDate(e.target.value)} required/></div><div className="space-y-1"><Label>Moneda</Label><Select value={currency} onValueChange={v=>setCurrency(v as Currency)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="CUP">CUP</SelectItem><SelectItem value="USD">USD</SelectItem></SelectContent></Select></div><div className="space-y-1"><Label>Importe</Label><Input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></div><div className="space-y-1 sm:col-span-2"><Label>Caja</Label><Select value={boxId} onValueChange={setBoxId}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{state.cashBoxes.filter(b=>b.active).map(b=><SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent></Select></div></div>
    <div className="rounded-lg bg-muted p-3 text-sm"><div className="flex justify-between"><span>Saldo actual</span><strong>{formatMoney(balance,currency)}</strong></div><div className="flex justify-between"><span>Saldo tras el gasto</span><strong>{formatMoney(balance-(Number.isFinite(numeric)?numeric:0),currency)}</strong></div></div>
    <DialogFooter><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button><Button type="submit" disabled={saving}>{saving?"Guardando…":"Confirmar gasto"}</Button></DialogFooter>
  </form></DialogContent></Dialog>;
}

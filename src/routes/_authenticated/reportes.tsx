/* eslint-disable prettier/prettier -- Keep the reporting layout compact. */
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BarChart3, Coins, ReceiptText, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatCard, TableShell } from "@/components/common";
import { formatMoney, formatNumber, todayISO } from "@/lib/format";
import { useBusiness } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/reportes")({ component: ReportsPage });

function ReportsPage() {
  const {state}=useBusiness();
  const today=todayISO();
  const [from,setFrom]=useState(`${today.slice(0,7)}-01`);
  const [to,setTo]=useState(today);
  const report=useMemo(()=>{
    const sales=state.sales.filter(s=>s.status==="confirmada"&&s.date.slice(0,10)>=from&&s.date.slice(0,10)<=to);
    const expenses=state.expenses.filter(e=>e.date.slice(0,10)>=from&&e.date.slice(0,10)<=to);
    const revenueCUP=sales.reduce((sum,s)=>sum+s.totalCUP,0);
    const costCUP=sales.reduce((sum,s)=>sum+s.costCUP,0);
    const expenseCUP=expenses.reduce((sum,e)=>sum+e.amountCUP,0);
    const products=new Map<string,{name:string;quantity:number;revenueCUP:number}>();
    for(const sale of sales) for(const line of sale.lines) {
      const name=line.productName??state.products.find(p=>p.id===line.productId)?.name??line.presentation;
      const current=products.get(line.productId)??{name,quantity:0,revenueCUP:0};
      current.quantity+=line.quantity;
      current.revenueCUP+=line.total*sale.exchangeRate;
      products.set(line.productId,current);
    }
    return {
      sales,expenses,revenueCUP,costCUP,expenseCUP,
      grossProfit:revenueCUP-costCUP,
      netProfit:revenueCUP-costCUP-expenseCUP,
      cupSales:sales.filter(s=>s.currency==="CUP").reduce((sum,s)=>sum+s.total,0),
      usdSales:sales.filter(s=>s.currency==="USD").reduce((sum,s)=>sum+s.total,0),
      productRows:[...products.values()].sort((a,b)=>b.revenueCUP-a.revenueCUP),
    };
  },[state.sales,state.expenses,state.products,from,to]);
  return <div className="space-y-6">
    <div><h1 className="text-2xl font-semibold tracking-tight">Reportes</h1><p className="text-sm text-muted-foreground">Resultados del negocio por período. Los importes equivalentes se calculan con la tasa histórica de cada operación.</p></div>
    <Card><CardContent className="grid gap-3 p-4 sm:grid-cols-2"><div className="space-y-1"><Label>Desde</Label><Input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}/></div><div className="space-y-1"><Label>Hasta</Label><Input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></div></CardContent></Card>
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
      <StatCard title="Ventas CUP" value={formatMoney(report.cupSales,"CUP")} description={String(report.sales.length)+" operaciones"} icon={Coins}/>
      <StatCard title="Ventas USD" value={formatMoney(report.usdSales,"USD")} icon={Coins}/>
      <StatCard title="Ganancia bruta" value={formatMoney(report.grossProfit,"CUP")} description="Ventas equivalentes menos costo vendido" icon={TrendingUp} tone={report.grossProfit<0?"warning":"success"}/>
      <StatCard title="Ganancia neta estimada" value={formatMoney(report.netProfit,"CUP")} description="Después de gastos registrados" icon={BarChart3} tone={report.netProfit<0?"warning":"success"}/>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Costo de mercancía vendida</p><p className="mt-1 text-lg font-semibold">{formatMoney(report.costCUP,"CUP")}</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Gastos operativos</p><p className="mt-1 text-lg font-semibold">{formatMoney(report.expenseCUP,"CUP")}</p></CardContent></Card>
      <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">Ventas equivalentes</p><p className="mt-1 text-lg font-semibold">{formatMoney(report.revenueCUP,"CUP")}</p></CardContent></Card>
    </div>
    <section className="space-y-3"><div className="flex items-center gap-2"><ReceiptText className="h-5 w-5"/><h2 className="text-lg font-semibold">Productos vendidos</h2></div>
      {report.productRows.length?<TableShell><table className="w-full min-w-[520px] text-sm"><thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr><th className="px-4 py-3">Producto</th><th className="px-4 py-3 text-right">Cantidad</th><th className="px-4 py-3 text-right">Venta equivalente CUP (informativa)</th></tr></thead><tbody>{report.productRows.map((p,i)=><tr key={p.name+"-"+i} className="border-t"><td className="px-4 py-3 font-medium">{p.name}</td><td className="px-4 py-3 text-right">{formatNumber(p.quantity)}</td><td className="px-4 py-3 text-right">{formatMoney(p.revenueCUP,"CUP")}</td></tr>)}</tbody></table></TableShell>:<p className="rounded-lg border p-4 text-sm text-muted-foreground">No hay ventas confirmadas en este período.</p>}
    </section>
    <section className="space-y-3"><h2 className="text-lg font-semibold">Gastos del período</h2>
      {report.expenses.length?<TableShell><table className="w-full min-w-[480px] text-sm"><thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Concepto</th><th className="px-4 py-3 text-right">Importe</th><th className="px-4 py-3 text-right">Equivalente CUP (informativo)</th></tr></thead><tbody>{report.expenses.map(e=><tr key={e.id} className="border-t"><td className="px-4 py-3">{e.date}</td><td className="px-4 py-3">{e.category} · {e.description}</td><td className="px-4 py-3 text-right">{formatMoney(e.amount,e.currency)}</td><td className="px-4 py-3 text-right">{formatMoney(e.amountCUP,"CUP")}</td></tr>)}</tbody></table></TableShell>:<p className="rounded-lg border p-4 text-sm text-muted-foreground">No hay gastos registrados en este período.</p>}
    </section>
    <p className="text-xs text-muted-foreground">Nota: la ganancia neta es una estimación operativa basada en ventas confirmadas, costo histórico de las unidades vendidas y gastos registrados. No incluye ajustes contables, impuestos ni otros conceptos que aún no estén implementados.</p>
  </div>;
}

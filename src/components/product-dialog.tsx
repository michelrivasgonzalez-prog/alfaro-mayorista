import { useEffect, useState, type FormEvent, type ReactNode } from "react";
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
import { Switch } from "@/components/ui/switch";
import { getErrorMessage } from "@/components/common";
import { useBusiness } from "@/lib/store";
import type { Product } from "@/lib/types";

export function ProductDialog({ children, product }: { children: ReactNode; product?: Product }) {
  const { state, actions } = useBusiness();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [presentation, setPresentation] = useState("");
  const [baseUnit, setBaseUnit] = useState("");
  const [unitsPerPresentation, setUnitsPerPresentation] = useState("1");
  const [priceWholesale, setPriceWholesale] = useState("0");
  const [priceRetail, setPriceRetail] = useState("");
  const [supplierId, setSupplierId] = useState("none");
  const [minStock, setMinStock] = useState("0");
  const [openingStock, setOpeningStock] = useState("0");
  const [averageCost, setAverageCost] = useState("0");
  const [allowFraction, setAllowFraction] = useState(false);

  useEffect(() => {
    if (!open || !product) return;
    setName(product.name);
    setCategory(product.category);
    setPresentation(product.presentation);
    setBaseUnit(product.baseUnit);
    setUnitsPerPresentation(String(product.unitsPerPresentation));
    setPriceWholesale(String(product.priceWholesaleCUP));
    setPriceRetail(product.priceRetailCUP === null ? "" : String(product.priceRetailCUP));
    setSupplierId(product.supplierId ?? "none");
    setMinStock(String(product.minStockPresentations));
    setOpeningStock("0");
    setAverageCost("0");
    setAllowFraction(product.allowFraction);
  }, [open, product]);

  function reset() {
    setName("");
    setCategory("");
    setPresentation("");
    setBaseUnit("");
    setUnitsPerPresentation("1");
    setPriceWholesale("0");
    setPriceRetail("");
    setSupplierId("none");
    setMinStock("0");
    setOpeningStock("0");
    setAverageCost("0");
    setAllowFraction(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const details = {
        name,
        category,
        presentation,
        baseUnit,
        unitsPerPresentation: Number(unitsPerPresentation),
        allowFraction,
        priceWholesaleCUP: Number(priceWholesale),
        priceRetailCUP: priceRetail ? Number(priceRetail) : null,
        supplierId: supplierId === "none" ? null : supplierId,
        minStockPresentations: Number(minStock),
      };
      if (product) {
        await actions.updateProduct(product.id, details);
        toast.success("Producto actualizado correctamente.");
      } else {
        await actions.addProduct({
          ...details,
          openingStock: Number(openingStock),
          averageCostCUP: Number(averageCost),
        });
        toast.success("Producto creado correctamente.");
      }
      setOpen(false);
      reset();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{product ? "Editar producto" : "Nuevo producto"}</DialogTitle>
          <DialogDescription>
            {product
              ? "Actualiza los datos comerciales sin modificar el stock ni el costo histórico."
              : "Define la presentación comercial y su equivalencia en la unidad base."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="product-name">Nombre del producto</Label>
              <Input
                id="product-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ej.: Azúcar blanca"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-category">Categoría</Label>
              <Input
                id="product-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="Alimentos"
              />
            </div>
            <div className="space-y-2">
              <Label>Proveedor habitual</Label>
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger>
                  <SelectValue placeholder="Sin proveedor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin proveedor</SelectItem>
                  {state.suppliers.map((supplier) => (
                    <SelectItem key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-presentation">Presentación comercial</Label>
              <Input
                id="product-presentation"
                value={presentation}
                onChange={(event) => setPresentation(event.target.value)}
                placeholder="paca, caja, saco, galón…"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-base-unit">Unidad base</Label>
              <Input
                id="product-base-unit"
                value={baseUnit}
                onChange={(event) => setBaseUnit(event.target.value)}
                placeholder="bolsa, lb, paquete…"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-equivalence">Equivalencia por presentación</Label>
              <Input
                id="product-equivalence"
                type="number"
                min="0.001"
                step="0.001"
                value={unitsPerPresentation}
                onChange={(event) => setUnitsPerPresentation(event.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">Ej.: 1 caja = 40 lb.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-min">Stock mínimo (presentaciones)</Label>
              <Input
                id="product-min"
                type="number"
                min="0"
                step={allowFraction ? "0.01" : "1"}
                value={minStock}
                onChange={(event) => setMinStock(event.target.value)}
              />
            </div>
            {!product ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="product-stock">Stock inicial (presentaciones)</Label>
                  <Input
                    id="product-stock"
                    type="number"
                    min="0"
                    step={allowFraction ? "0.01" : "1"}
                    value={openingStock}
                    onChange={(event) => setOpeningStock(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="product-cost">Costo promedio inicial (CUP/presentación)</Label>
                  <Input
                    id="product-cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={averageCost}
                    onChange={(event) => setAverageCost(event.target.value)}
                  />
                </div>
              </>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="product-wholesale">Precio mayorista (CUP)</Label>
              <Input
                id="product-wholesale"
                type="number"
                min="0"
                step="0.01"
                value={priceWholesale}
                onChange={(event) => setPriceWholesale(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-retail">Precio detalle opcional (CUP)</Label>
              <Input
                id="product-retail"
                type="number"
                min="0"
                step="0.01"
                value={priceRetail}
                onChange={(event) => setPriceRetail(event.target.value)}
                placeholder="No aplica"
              />
            </div>
          </div>
          <div className="flex items-start justify-between gap-4 rounded-lg bg-muted/60 p-3">
            <div>
              <Label htmlFor="product-fraction">Permitir fraccionar la presentación</Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Déjalo apagado para vender pacas, cajas o sacos completos.
              </p>
            </div>
            <Switch
              id="product-fraction"
              checked={allowFraction}
              onCheckedChange={setAllowFraction}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit">{product ? "Guardar cambios" : "Guardar producto"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

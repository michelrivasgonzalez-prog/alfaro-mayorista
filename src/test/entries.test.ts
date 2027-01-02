import { describe, expect, it } from "vitest";
import {
  addProduct,
  allocateSupplierAdvance,
  annulEntry,
  commitEntry,
  commitSale,
  confirmEntry,
  getCashBalance,
  getPayables,
  getUnallocatedSupplierAdvance,
  saveEntryDraft,
  registerManualCashMovement,
  type EntryDraftInput,
} from "@/lib/business";
import { createEmptyState, DEFAULT_BOX_ID } from "@/lib/demo-data";
import type { AppState, Product, Supplier } from "@/lib/types";

function fixture(): { state: AppState; supplier: Supplier; product: Product } {
  const state = createEmptyState();
  state.currentRate = 400;
  const supplier: Supplier = {
    id: "sup-1",
    name: "Proveedor de prueba",
    phone: "",
    notes: "",
    createdAt: "2026-12-29T00:00:00.000Z",
  };
  const product: Product = {
    id: "prod-1",
    name: "Pollo de prueba",
    category: "Alimentos",
    presentation: "caja",
    baseUnit: "lb",
    unitsPerPresentation: 40,
    allowFraction: false,
    stockPresentations: 10,
    averageCostCUP: 4000,
    priceWholesaleCUP: 7000,
    priceRetailCUP: null,
    supplierId: supplier.id,
    minStockPresentations: 0,
    active: true,
    createdAt: "2026-12-29T00:00:00.000Z",
  };
  state.suppliers.push(supplier);
  state.products.push(product);
  return { state, supplier, product };
}

function funded(state: AppState, currency: "CUP" | "USD", amount: number): AppState {
  return registerManualCashMovement(state, {
    date: "2026-12-29",
    type: "apertura",
    direction: "entrada",
    currency,
    amount,
    boxId: DEFAULT_BOX_ID,
    description: "Fondo de prueba",
    createdBy: "pruebas@alfaro.local",
  });
}

function entryInput(overrides: Partial<EntryDraftInput> = {}): EntryDraftInput {
  return {
    supplierId: "sup-1",
    date: "2026-12-29",
    reference: "FAC-001",
    currency: "CUP",
    notes: "Recepción de prueba",
    createdBy: "pruebas@alfaro.local",
    lines: [{ productId: "prod-1", quantity: 5, unitCost: 6000 }],
    ...overrides,
  };
}

describe("Entradas de mercancía", () => {
  it("guarda equivalencias en borrador sin mover stock, deuda ni caja", () => {
    const { state } = fixture();
    const result = saveEntryDraft(state, entryInput());
    const entry = result.state.entries[0];

    expect(entry?.status).toBe("borrador");
    expect(entry?.lines[0]?.baseQuantity).toBe(200);
    expect(entry?.lines[0]?.unitsPerPresentation).toBe(40);
    expect(result.state.products[0]?.stockPresentations).toBe(10);
    expect(result.state.products[0]?.averageCostCUP).toBe(4000);
    expect(getPayables(result.state)).toEqual({ CUP: 0, USD: 0 });
    expect(result.state.cashMovements).toHaveLength(0);
  });

  it("confirma una sola vez, aplica costo promedio y deja el total a crédito", () => {
    const { state } = fixture();
    const draft = saveEntryDraft(state, entryInput());
    const result = confirmEntry(draft.state, draft.id, {
      paidAmount: 0,
      boxId: DEFAULT_BOX_ID,
      createdBy: "pruebas@alfaro.local",
    });
    const entry = result.state.entries[0];

    expect(result.state.products[0]?.stockPresentations).toBe(15);
    expect(result.state.products[0]?.averageCostCUP).toBeCloseTo(4666.666667, 6);
    expect(entry?.total).toBe(30000);
    expect(entry?.balance).toBe(30000);
    expect(getPayables(result.state).CUP).toBe(30000);
    expect(result.state.cashMovements).toHaveLength(0);
    expect(() =>
      confirmEntry(result.state, result.id, {
        paidAmount: 0,
        boxId: DEFAULT_BOX_ID,
        createdBy: "pruebas@alfaro.local",
      }),
    ).toThrow("no se puede repetir");
    expect(result.state.supplierPayments).toHaveLength(0);
  });

  it("registra un solo pago y separa el saldo pendiente al confirmar", () => {
    const { state } = fixture();
    const result = commitEntry(funded(state, "CUP", 100000), {
      ...entryInput(),
      paidAmount: 12000,
      boxId: DEFAULT_BOX_ID,
    });
    const entry = result.state.entries[0];

    expect(entry?.paidAmount).toBe(12000);
    expect(entry?.balance).toBe(18000);
    expect(result.state.supplierPayments).toHaveLength(1);
    expect(result.state.supplierPayments[0]?.allocations).toEqual([
      { documentId: result.id, amount: 12000 },
    ]);
    expect(result.state.cashMovements).toHaveLength(2);
    expect(getCashBalance(result.state, "CUP")).toBe(88000);
    expect(getPayables(result.state).CUP).toBe(18000);
  });

  it("mantiene USD y CUP independientes y usa la tasa solo para el costo informativo", () => {
    const { state } = fixture();
    const result = commitEntry(funded(state, "USD", 100), {
      ...entryInput({
        currency: "USD",
        lines: [{ productId: "prod-1", quantity: 2, unitCost: 50 }],
      }),
      paidAmount: 25,
      boxId: DEFAULT_BOX_ID,
    });

    expect(result.state.entries[0]?.lines[0]?.unitCostCUP).toBe(20000);
    expect(result.state.entries[0]?.balance).toBe(75);
    expect(getPayables(result.state)).toEqual({ CUP: 0, USD: 75 });
    expect(getCashBalance(result.state, "USD")).toBe(75);
    expect(getCashBalance(result.state, "CUP")).toBe(0);
  });

  it("anula con motivo, revierte inventario y convierte lo pagado en anticipo sin mover caja", () => {
    const { state } = fixture();
    const confirmed = commitEntry(funded(state, "CUP", 100000), {
      ...entryInput(),
      paidAmount: 12000,
      boxId: DEFAULT_BOX_ID,
    });
    const payment = confirmed.state.supplierPayments[0];
    if (!payment) throw new Error("Falta el pago de la prueba");
    const second = commitEntry(confirmed.state, {
      ...entryInput({
        reference: "FAC-002",
        lines: [{ productId: "prod-1", quantity: 1, unitCost: 6000 }],
      }),
      paidAmount: 0,
      boxId: DEFAULT_BOX_ID,
    });
    const result = annulEntry(
      second.state,
      confirmed.id,
      "Mercancía devuelta",
      "pruebas@alfaro.local",
    );
    const annulled = result.entries.find((entry) => entry.id === confirmed.id);
    const remainingPayment = result.supplierPayments.find((item) => item.id === payment.id);
    if (!remainingPayment) throw new Error("Falta el pago anulado de la prueba");

    expect(annulled?.status).toBe("anulada");
    expect(annulled?.annulmentReason).toBe("Mercancía devuelta");
    expect(annulled?.annulledBalance).toBe(18000);
    expect(annulled?.balance).toBe(0);
    expect(result.products[0]?.stockPresentations).toBe(11);
    // La anulación revierte stock, pero no reescribe el costo medio aplicado a operaciones posteriores.
    expect(result.products[0]?.averageCostCUP).toBe(second.state.products[0]?.averageCostCUP);
    expect(result.cashMovements).toHaveLength(2);
    expect(getUnallocatedSupplierAdvance(result, remainingPayment)).toBe(12000);

    const allocated = allocateSupplierAdvance(result, {
      paymentId: payment.id,
      entryId: second.id,
      amount: 5000,
    });
    expect(allocated.cashMovements).toHaveLength(2);
    expect(allocated.entries.find((entry) => entry.id === second.id)?.paidAmount).toBe(5000);
    expect(
      getUnallocatedSupplierAdvance(allocated, allocated.supplierPayments[0] ?? remainingPayment),
    ).toBe(7000);
  });

  it("bloquea una anulación que dejaría stock negativo", () => {
    const { state } = fixture();
    state.clients.push({
      id: "cli-1",
      name: "Cliente mayorista",
      type: "mayorista",
      phone: "",
      notes: "",
      createdAt: "2026-12-29T00:00:00.000Z",
    });
    const confirmed = commitEntry(state, { ...entryInput(), paidAmount: 0, boxId: DEFAULT_BOX_ID });
    const sold = commitSale(confirmed.state, {
      date: "2026-12-29",
      type: "mayorista",
      clientId: "cli-1",
      currency: "CUP",
      paidAmount: 84000,
      discount: 0,
      boxId: DEFAULT_BOX_ID,
      orderId: null,
      createdBy: "pruebas@alfaro.local",
      lines: [{ productId: "prod-1", quantity: 12, unitPrice: 7000 }],
    });

    expect(sold.state.products[0]?.stockPresentations).toBe(3);
    expect(() =>
      annulEntry(sold.state, confirmed.id, "Reversión imposible", "pruebas@alfaro.local"),
    ).toThrow("no tiene suficientes existencias");
    expect(sold.state.entries[0]?.status).toBe("confirmada");
  });

  it("rechaza cantidades o costos no positivos y productos repetidos", () => {
    const { state } = fixture();
    expect(() =>
      saveEntryDraft(
        state,
        entryInput({ lines: [{ productId: "prod-1", quantity: 0, unitCost: 6000 }] }),
      ),
    ).toThrow("cantidad");
    expect(() =>
      saveEntryDraft(
        state,
        entryInput({ lines: [{ productId: "prod-1", quantity: 1, unitCost: 0 }] }),
      ),
    ).toThrow("costo unitario");
    expect(() =>
      saveEntryDraft(
        state,
        entryInput({
          lines: [
            { productId: "prod-1", quantity: 1, unitCost: 6000 },
            { productId: "prod-1", quantity: 1, unitCost: 6000 },
          ],
        }),
      ),
    ).toThrow("No repitas");
  });

  it("no duplica un producto activo con el mismo nombre y presentación", () => {
    const state = createEmptyState();
    const input = {
      name: "Azúcar",
      category: "Alimentos",
      presentation: "paca",
      baseUnit: "bolsa",
      unitsPerPresentation: 12,
      allowFraction: false,
      priceWholesaleCUP: 1000,
      priceRetailCUP: null,
      supplierId: null,
      minStockPresentations: 0,
      openingStock: 0,
      averageCostCUP: 0,
    };
    const result = addProduct(state, input);
    expect(() => addProduct(result, { ...input, name: "azúcar", presentation: "PACA" })).toThrow(
      "Ya existe",
    );
  });
});

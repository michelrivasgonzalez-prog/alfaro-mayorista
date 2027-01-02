/* eslint-disable prettier/prettier -- Keep fixture assertions compact. */
import { describe, expect, it } from "vitest";
import { commitSale, getCashBalance } from "@/lib/business";
import { createEmptyState, DEFAULT_BOX_ID } from "@/lib/demo-data";
import type { AppState, Client, Product } from "@/lib/types";

function fixture(): { state: AppState; wholesale: Client; retail: Client; product: Product } {
  const state = createEmptyState();
  state.currentRate = 400;
  const wholesale: Client = { id: "cli-wholesale", name: "Cliente mayorista", type: "mayorista", phone: "", notes: "", createdAt: "2027-01-02T00:00:00.000Z" };
  const retail: Client = { id: "cli-retail", name: "Cliente minorista", type: "minorista", phone: "", notes: "", createdAt: "2027-01-02T00:00:00.000Z" };
  const product: Product = {
    id: "prod-1", name: "Arroz", category: "Alimentos", presentation: "saco", baseUnit: "kg",
    unitsPerPresentation: 25, allowFraction: false, stockPresentations: 10, averageCostCUP: 3000,
    priceWholesaleCUP: 4000, priceRetailCUP: 4500, supplierId: null, minStockPresentations: 0,
    active: true, createdAt: "2027-01-02T00:00:00.000Z",
  };
  state.clients.push(wholesale, retail);
  state.products.push(product);
  return { state, wholesale, retail, product };
}

const input = (overrides: Partial<Parameters<typeof commitSale>[1]> = {}): Parameters<typeof commitSale>[1] => ({
  date: "2027-01-02", type: "mayorista", clientId: "cli-wholesale", currency: "CUP",
  paidAmount: 4000, discount: 0, boxId: DEFAULT_BOX_ID, orderId: null,
  createdBy: "pruebas@alfaro.local", lines: [{ productId: "prod-1", quantity: 1, unitPrice: 4000 }],
  ...overrides,
});

describe("Ventas", () => {
  it("descuenta inventario, conserva el costo histórico y registra solo el cobro neto en caja", () => {
    const { state } = fixture();
    const result = commitSale(state, input());
    const sale = result.state.sales[0];
    expect(result.state.products[0]?.stockPresentations).toBe(9);
    expect(sale?.total).toBe(4000);
    expect(sale?.costCUP).toBe(3000);
    expect(sale?.lines[0]?.presentation).toBe("saco");
    expect(sale?.lines[0]?.productName).toBe("Arroz");
    expect(result.state.cashMovements).toHaveLength(1);
    expect(result.state.cashMovements[0]?.amount).toBe(4000);
    expect(getCashBalance(result.state, "CUP", DEFAULT_BOX_ID)).toBe(4000);
  });

  it("permite saldo pendiente únicamente a clientes mayoristas registrados", () => {
    const { state, wholesale, retail } = fixture();
    const credit = commitSale(state, input({ paidAmount: 1000 }));
    expect(credit.state.sales[0]?.balance).toBe(3000);
    expect(() => commitSale(state, input({ clientId: null, paidAmount: 1000 }))).toThrow("crédito");
    expect(() => commitSale(state, input({ clientId: retail.id, paidAmount: 1000 }))).toThrow("crédito");
    expect(() => commitSale(state, input({ type: "detalle", clientId: wholesale.id, paidAmount: 1000 }))).toThrow("crédito");
  });

  it("mantiene CUP y USD separados y fija la tasa de cambio de la venta", () => {
    const { state } = fixture();
    const result = commitSale(state, input({ currency: "USD", paidAmount: 10, lines: [{ productId: "prod-1", quantity: 1, unitPrice: 10 }] }));
    expect(result.state.sales[0]?.exchangeRate).toBe(400);
    expect(result.state.sales[0]?.totalCUP).toBe(4000);
    expect(getCashBalance(result.state, "USD", DEFAULT_BOX_ID)).toBe(10);
    expect(getCashBalance(result.state, "CUP", DEFAULT_BOX_ID)).toBe(0);
  });

  it("rechaza stock insuficiente, productos inactivos y precios inválidos", () => {
    const { state, product } = fixture();
    expect(() => commitSale(state, input({ lines: [{ productId: product.id, quantity: 11, unitPrice: 4000 }] }))).toThrow("Stock insuficiente");
    const inactive = structuredClone(state);
    inactive.products[0]!.active = false;
    expect(() => commitSale(inactive, input())).toThrow("inactivo");
    expect(() => commitSale(state, input({ lines: [{ productId: product.id, quantity: 1, unitPrice: Number.NaN }] }))).toThrow("precio");
  });
});

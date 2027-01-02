import { describe, expect, it } from "vitest";
import {
  commitOrder,
  deliverOrder,
  getAvailableStock,
  getReservedQuantity,
  updateOrderStatus,
} from "@/lib/business";
import { createEmptyState, DEFAULT_BOX_ID } from "@/lib/demo-data";
import type { AppState, Client, Product } from "@/lib/types";

function fixture(): { state: AppState; client: Client; product: Product } {
  const state = createEmptyState();
  state.currentRate = 400;
  const client: Client = {
    id: "cli-wholesale",
    name: "Cliente mayorista",
    type: "mayorista",
    phone: "",
    notes: "",
    createdAt: "2027-01-02T00:00:00.000Z",
  };
  const product: Product = {
    id: "prod-1",
    name: "Arroz",
    category: "Alimentos",
    presentation: "saco",
    baseUnit: "kg",
    unitsPerPresentation: 25,
    allowFraction: false,
    stockPresentations: 10,
    averageCostCUP: 3000,
    priceWholesaleCUP: 4000,
    priceRetailCUP: 4500,
    supplierId: null,
    minStockPresentations: 0,
    active: true,
    createdAt: "2027-01-02T00:00:00.000Z",
  };
  state.clients.push(client);
  state.products.push(product);
  return { state, client, product };
}

function orderInput(clientId: string, quantity = 6): Parameters<typeof commitOrder>[1] {
  return {
    date: "2027-01-02",
    clientId,
    clientName: "Cliente mayorista",
    saleType: "mayorista",
    currency: "CUP",
    notes: "",
    createdBy: "pruebas@alfaro.local",
    lines: [{ productId: "prod-1", quantity, unitPrice: 4000 }],
  };
}

describe("Pedidos y reservas de inventario", () => {
  it("un pedido pendiente no reserva; al confirmarlo reduce la disponibilidad, no el stock físico", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    expect(created.state.products[0]?.stockPresentations).toBe(10);
    expect(getReservedQuantity(created.state, product.id)).toBe(0);
    expect(getAvailableStock(created.state, product.id)).toBe(10);

    const confirmed = updateOrderStatus(created.state, created.id, "confirmado");
    expect(confirmed.products[0]?.stockPresentations).toBe(10);
    expect(getReservedQuantity(confirmed, product.id)).toBe(6);
    expect(getAvailableStock(confirmed, product.id)).toBe(4);
  });

  it("impide vender existencias reservadas y convierte la reserva entregada en salida física una sola vez", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    const confirmed = updateOrderStatus(created.state, created.id, "confirmado");

    expect(() => {
      const sale = {
        date: "2027-01-02",
        type: "mayorista" as const,
        clientId: client.id,
        currency: "CUP" as const,
        paidAmount: 0,
        discount: 0,
        boxId: DEFAULT_BOX_ID,
        orderId: null,
        createdBy: "pruebas@alfaro.local",
        lines: [{ productId: product.id, quantity: 5, unitPrice: 4000 }],
      };
      // Cinco unidades no están disponibles: seis de las diez están reservadas.
      return import("@/lib/business").then(({ commitSale }) => commitSale(confirmed, sale));
    }).toThrow;

    const delivered = deliverOrder(confirmed, {
      orderId: created.id,
      quantities: { [product.id]: 2 },
      paidAmount: 0,
      discount: 0,
      boxId: DEFAULT_BOX_ID,
      date: "2027-01-02",
      createdBy: "pruebas@alfaro.local",
    });
    expect(delivered.state.products[0]?.stockPresentations).toBe(8);
    expect(getReservedQuantity(delivered.state, product.id)).toBe(4);
    expect(getAvailableStock(delivered.state, product.id)).toBe(4);
    expect(delivered.state.orders[0]?.status).toBe("parcial");
    expect(delivered.state.sales).toHaveLength(1);
  });

  it("cancelar un pedido confirmado libera toda la reserva sin alterar el inventario físico", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    const confirmed = updateOrderStatus(created.state, created.id, "confirmado");
    const cancelled = updateOrderStatus(confirmed, created.id, "cancelado");
    expect(cancelled.products[0]?.stockPresentations).toBe(10);
    expect(getReservedQuantity(cancelled, product.id)).toBe(0);
    expect(getAvailableStock(cancelled, product.id)).toBe(10);
  });

  it("cancelar después de una entrega parcial libera solo lo pendiente y conserva lo entregado", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    const confirmed = updateOrderStatus(created.state, created.id, "confirmado");
    const delivered = deliverOrder(confirmed, {
      orderId: created.id,
      quantities: { [product.id]: 2 },
      paidAmount: 0,
      discount: 0,
      boxId: DEFAULT_BOX_ID,
      date: "2027-01-02",
      createdBy: "pruebas@alfaro.local",
    });
    const cancelled = updateOrderStatus(delivered.state, created.id, "cancelado");
    expect(cancelled.products[0]?.stockPresentations).toBe(8);
    expect(cancelled.orders[0]?.lines[0]?.deliveredQuantity).toBe(2);
    expect(getReservedQuantity(cancelled, product.id)).toBe(0);
    expect(getAvailableStock(cancelled, product.id)).toBe(8);
    expect(() =>
      deliverOrder(cancelled, {
        orderId: created.id,
        quantities: { [product.id]: 1 },
        paidAmount: 0,
        discount: 0,
        boxId: DEFAULT_BOX_ID,
        date: "2027-01-02",
        createdBy: "pruebas@alfaro.local",
      }),
    ).toThrow("confirmados");
  });

  it("rechaza confirmar un pedido que excede la disponibilidad y no modifica el estado", () => {
    const { state, client, product } = fixture();
    const first = commitOrder(state, orderInput(client.id, 7));
    const confirmed = updateOrderStatus(first.state, first.id, "confirmado");
    const second = commitOrder(confirmed, orderInput(client.id, 4));
    expect(() => updateOrderStatus(second.state, second.id, "confirmado")).toThrow(
      "disponibles suficientes",
    );
    expect(second.state.orders.find((order) => order.id === second.id)?.status).toBe("pendiente");
    expect(getAvailableStock(confirmed, product.id)).toBe(3);
  });
});

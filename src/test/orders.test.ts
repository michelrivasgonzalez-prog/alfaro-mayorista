import { describe, expect, it } from "vitest";
import {
  commitOrder,
  commitSale,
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

function deliveryInput(orderId: string, productId: string, quantity: number) {
  return {
    orderId,
    quantities: { [productId]: quantity },
    paidAmount: 0,
    discount: 0,
    boxId: DEFAULT_BOX_ID,
    date: "2027-01-02",
    createdBy: "pruebas@alfaro.local",
  };
}

describe("Pedidos con reserva inmediata", () => {
  it("reserva la disponibilidad al crear el pedido sin modificar el stock físico", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    expect(created.state.products[0]?.stockPresentations).toBe(10);
    expect(getReservedQuantity(created.state, product.id)).toBe(6);
    expect(getAvailableStock(created.state, product.id)).toBe(4);
    expect(created.state.orders[0]?.status).toBe("pendiente");
  });

  it("impide crear pedidos que excedan la disponibilidad ya reservada", () => {
    const { state, client, product } = fixture();
    const first = commitOrder(state, orderInput(client.id, 7));
    expect(() => commitOrder(first.state, orderInput(client.id, 4))).toThrow(
      "Stock insuficiente para reservar",
    );
    expect(getAvailableStock(first.state, product.id)).toBe(3);
  });

  it("impide vender unidades comprometidas por un pedido pendiente", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    expect(() =>
      commitSale(created.state, {
        date: "2027-01-02",
        type: "mayorista",
        clientId: client.id,
        currency: "CUP",
        paidAmount: 0,
        discount: 0,
        boxId: DEFAULT_BOX_ID,
        orderId: null,
        createdBy: "pruebas@alfaro.local",
        lines: [{ productId: product.id, quantity: 5, unitPrice: 4000 }],
      }),
    ).toThrow("Stock insuficiente");
  });

  it("cancelar libera toda la reserva sin alterar el inventario físico", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    const cancelled = updateOrderStatus(created.state, created.id, "cancelado");
    expect(cancelled.products[0]?.stockPresentations).toBe(10);
    expect(getReservedQuantity(cancelled, product.id)).toBe(0);
    expect(getAvailableStock(cancelled, product.id)).toBe(10);
    expect(cancelled.orders[0]?.status).toBe("cancelado");
  });

  it("una conversión parcial descuenta lo entregado y mantiene reservado el resto", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    const delivered = deliverOrder(created.state, deliveryInput(created.id, product.id, 2));
    expect(delivered.state.products[0]?.stockPresentations).toBe(8);
    expect(getReservedQuantity(delivered.state, product.id)).toBe(4);
    expect(getAvailableStock(delivered.state, product.id)).toBe(4);
    expect(delivered.state.orders[0]?.status).toBe("pendiente");
    expect(delivered.state.orders[0]?.saleIds).toEqual([delivered.id]);
    expect(delivered.state.sales[0]?.orderId).toBe(created.id);
  });

  it("convertir el resto completa la venta, elimina la reserva y conserva el pedido en historial", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    const partial = deliverOrder(created.state, deliveryInput(created.id, product.id, 2));
    const completed = deliverOrder(partial.state, deliveryInput(created.id, product.id, 4));
    expect(completed.state.products[0]?.stockPresentations).toBe(4);
    expect(getReservedQuantity(completed.state, product.id)).toBe(0);
    expect(getAvailableStock(completed.state, product.id)).toBe(4);
    expect(completed.state.orders[0]?.status).toBe("entregado");
    expect(completed.state.orders[0]?.saleIds).toHaveLength(2);
    expect(completed.state.sales).toHaveLength(2);
  });

  it("cancelar después de una conversión parcial libera solo lo que queda reservado", () => {
    const { state, client, product } = fixture();
    const created = commitOrder(state, orderInput(client.id, 6));
    const partial = deliverOrder(created.state, deliveryInput(created.id, product.id, 2));
    const cancelled = updateOrderStatus(partial.state, created.id, "cancelado");
    expect(cancelled.products[0]?.stockPresentations).toBe(8);
    expect(cancelled.orders[0]?.lines[0]?.deliveredQuantity).toBe(2);
    expect(getReservedQuantity(cancelled, product.id)).toBe(0);
    expect(getAvailableStock(cancelled, product.id)).toBe(8);
  });
});

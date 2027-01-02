/* eslint-disable prettier/prettier -- Keep accounting test cases compact. */
import { describe, expect, it } from "vitest";
import { getCashBalance, registerExpense, registerManualCashMovement } from "@/lib/business";
import { createEmptyState, DEFAULT_BOX_ID } from "@/lib/demo-data";

function withCash(currency: "CUP" | "USD", amount: number) {
  const state = createEmptyState();
  state.currentRate = 400;
  return registerManualCashMovement(state, {
    date: "2027-01-02",
    type: "apertura",
    direction: "entrada",
    currency,
    amount,
    boxId: DEFAULT_BOX_ID,
    description: "Fondo inicial de prueba",
    createdBy: "pruebas@alfaro.local",
  });
}

describe("Gastos y control de caja", () => {
  it("registra un gasto, fija su tasa histórica y descuenta la caja correcta", () => {
    const state = withCash("CUP", 1000);
    const result = registerExpense(state, {
      date: "2027-01-02",
      category: "Transporte",
      description: "Traslado de mercancía",
      currency: "CUP",
      amount: 250,
      boxId: DEFAULT_BOX_ID,
      createdBy: "pruebas@alfaro.local",
    });
    expect(result.expenses[0]?.amount).toBe(250);
    expect(result.expenses[0]?.amountCUP).toBe(250);
    expect(getCashBalance(result, "CUP", DEFAULT_BOX_ID)).toBe(750);
  });

  it("convierte los gastos USD con la tasa vigente y mantiene las monedas separadas", () => {
    const state = withCash("USD", 20);
    state.currentRate = 400;
    const result = registerExpense(state, {
      date: "2027-01-02",
      category: "Servicios",
      description: "Servicio en USD",
      currency: "USD",
      amount: 10,
      boxId: DEFAULT_BOX_ID,
      createdBy: "pruebas@alfaro.local",
    });
    expect(result.expenses[0]?.amountCUP).toBe(4000);
    expect(getCashBalance(result, "USD", DEFAULT_BOX_ID)).toBe(10);
    expect(getCashBalance(result, "CUP", DEFAULT_BOX_ID)).toBe(0);
  });

  it("bloquea gastos superiores al saldo, importes no finitos y descripciones vacías", () => {
    const state = withCash("CUP", 100);
    const input = {
      date: "2027-01-02",
      category: "General",
      description: "Gasto",
      currency: "CUP" as const,
      amount: 101,
      boxId: DEFAULT_BOX_ID,
      createdBy: "pruebas@alfaro.local",
    };
    expect(() => registerExpense(state, input)).toThrow("Saldo insuficiente");
    expect(() => registerExpense(state, { ...input, amount: Number.NaN })).toThrow("mayor que cero");
    expect(() => registerExpense(state, { ...input, description: " ", amount: 10 })).toThrow("Describe");
    expect(state.expenses).toHaveLength(0);
    expect(getCashBalance(state, "CUP", DEFAULT_BOX_ID)).toBe(100);
  });
});

/* eslint-disable prettier/prettier -- Keep accounting fixtures compact. */
import { describe, expect, it } from "vitest";
import {
  addCashBox,
  getCashBalance,
  recordCashCount,
  registerManualCashMovement,
  setCashBoxActive,
  setDefaultCashBox,
} from "@/lib/business";
import { createEmptyState, DEFAULT_BOX_ID } from "@/lib/demo-data";

describe("Caja", () => {
  it("registra entradas y salidas manuales separadas por moneda y caja", () => {
    let state = createEmptyState();
    state = registerManualCashMovement(state, {
      date: "2027-01-02", type: "apertura", direction: "entrada", currency: "CUP",
      amount: 10000, boxId: DEFAULT_BOX_ID, description: "Fondo inicial", createdBy: "pruebas",
    });
    state = registerManualCashMovement(state, {
      date: "2027-01-02", type: "retiro", direction: "salida", currency: "CUP",
      amount: 2500, boxId: DEFAULT_BOX_ID, description: "Retiro", createdBy: "pruebas",
    });
    expect(getCashBalance(state, "CUP", DEFAULT_BOX_ID)).toBe(7500);
    expect(getCashBalance(state, "USD", DEFAULT_BOX_ID)).toBe(0);
  });

  it("registra un arqueo sin modificar el saldo contable", () => {
    let state = createEmptyState();
    state = registerManualCashMovement(state, {
      date: "2027-01-02", type: "apertura", direction: "entrada", currency: "CUP",
      amount: 10000, boxId: DEFAULT_BOX_ID, description: "Fondo inicial", createdBy: "pruebas",
    });
    const before = getCashBalance(state, "CUP", DEFAULT_BOX_ID);
    const counted = recordCashCount(state, {
      boxId: DEFAULT_BOX_ID, date: "2027-01-02", currency: "CUP",
      physicalAmount: 9800, notes: "Faltan 200", createdBy: "pruebas",
    });
    expect(counted.cashCounts[0]?.expectedAmount).toBe(10000);
    expect(counted.cashCounts[0]?.difference).toBe(-200);
    expect(counted.cashMovements).toHaveLength(state.cashMovements.length);
    expect(getCashBalance(counted, "CUP", DEFAULT_BOX_ID)).toBe(before);
  });

  it("crea cajas, cambia la predeterminada y protege la última caja activa", () => {
    const initial = createEmptyState();
    const withSecond = addCashBox(initial, "Caja secundaria");
    const second = withSecond.cashBoxes.find((box) => box.name === "Caja secundaria");
    if (!second) throw new Error("No se creó la segunda caja.");
    const selected = setDefaultCashBox(withSecond, second.id);
    expect(selected.cashBoxes.find((box) => box.id === second.id)?.isDefault).toBe(true);
    expect(selected.cashBoxes.find((box) => box.id === DEFAULT_BOX_ID)?.isDefault).toBe(false);
    expect(() => setCashBoxActive(selected, second.id, false)).toThrow("predeterminada");
    const restoredDefault = setDefaultCashBox(selected, DEFAULT_BOX_ID);
    const inactiveSecond = setCashBoxActive(restoredDefault, second.id, false);
    expect(inactiveSecond.cashBoxes.find((box) => box.id === second.id)?.active).toBe(false);
    expect(() => setCashBoxActive(inactiveSecond, DEFAULT_BOX_ID, false)).toThrow("predeterminada");
  });

  it("rechaza importes y descripciones manuales inválidas", () => {
    const state = createEmptyState();
    expect(() => registerManualCashMovement(state, {
      date: "2027-01-02", type: "ingreso", direction: "entrada", currency: "CUP",
      amount: 0, boxId: DEFAULT_BOX_ID, description: "Ingreso", createdBy: "pruebas",
    })).toThrow("mayor que cero");
    expect(() => registerManualCashMovement(state, {
      date: "2027-01-02", type: "ingreso", direction: "entrada", currency: "CUP",
      amount: 100, boxId: DEFAULT_BOX_ID, description: " ", createdBy: "pruebas",
    })).toThrow("motivo");
  });
});

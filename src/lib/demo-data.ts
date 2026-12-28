import type { AppState } from "./types";

export const DEFAULT_BOX_ID = "caja-1";
export const LOCAL_USER = "Usuario";

export function createEmptyState(): AppState {
  return {
    version: 1,
    mode: "real",
    settings: { businessName: "AlFaro Mayorista", allowNegativeStock: false },
    products: [],
    suppliers: [],
    clients: [],
    entries: [],
    sales: [],
    orders: [],
    cashBoxes: [
      { id: DEFAULT_BOX_ID, name: "Caja 1", isDefault: true, active: true },
    ],
    cashMovements: [],
    clientPayments: [],
    supplierPayments: [],
    expenses: [],
    cashCounts: [],
    exchangeRates: [],
    currentRate: 0,
  };
}

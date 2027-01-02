import type { AppState, BusinessCatalogs } from "./types";

export const DEFAULT_BOX_ID = "caja-1";
export const LOCAL_USER = "Usuario";

export const DEFAULT_CATALOGS: BusinessCatalogs = {
  productCategories: ["Alimentos", "Bebidas", "Aseo", "Otros"],
  expenseCategories: ["Transporte", "Electricidad", "Salarios", "Alquiler", "Mantenimiento", "General"],
  baseUnits: ["unidad", "lb", "kg", "bolsa", "paquete", "litro", "botella", "lata"],
  presentations: ["unidad", "caja", "paca", "saco", "galón", "paquete", "fardo", "bulto"],
};

export function createEmptyState(): AppState {
  return {
    version: 1, mode: "real",
    settings: { businessName: "AlFaro Mayorista", allowNegativeStock: false, ...DEFAULT_CATALOGS },
    products: [], suppliers: [], clients: [], entries: [], sales: [], orders: [],
    cashBoxes: [{ id: DEFAULT_BOX_ID, name: "Caja 1", isDefault: true, active: true }],
    cashMovements: [], clientPayments: [], supplierPayments: [], expenses: [], cashCounts: [],
    exchangeRates: [], currentRate: 0,
  };
}
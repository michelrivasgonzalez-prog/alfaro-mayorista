import type { AppState } from "./types";
import { createEmptyState } from "./demo-data";

export function parseSharedState(value: unknown): { state: AppState; version: number } {
  if (!value || typeof value !== "object" || !("state" in value) || !("version" in value) || typeof value.version !== "number")
    throw new Error("Respuesta de guardado no válida.");
  return { state: validateImport(value.state), version: value.version };
}

export function validateImport(value: unknown): AppState {
  if (!value || typeof value !== "object") throw new Error("El archivo no contiene datos de AlFaro.");
  const candidate = value as Partial<AppState>;
  if (candidate.version !== 1 || candidate.mode !== "real")
    throw new Error("Solo se pueden importar datos reales de AlFaro, no demostraciones.");
  const empty = createEmptyState();
  for (const key of Object.keys(empty) as Array<keyof AppState>) {
    if (Array.isArray(empty[key])) {
      const collection = candidate[key];
      if (!Array.isArray(collection)) throw new Error(`Falta la colección ${key}.`);
      const ids = collection.map((item: unknown) => {
        if (!item || typeof item !== "object" || !("id" in item) || typeof item.id !== "string" || !item.id)
          throw new Error("Un registro no tiene identificador válido.");
        return item.id;
      });
      if (new Set(ids).size !== ids.length) throw new Error("El archivo contiene identificadores duplicados.");
    }
  }
  if (!candidate.settings || typeof candidate.settings.businessName !== "string" ||
      candidate.settings.allowNegativeStock !== false || !Number.isFinite(candidate.currentRate) ||
      (candidate.currentRate ?? -1) < 0)
    throw new Error("La configuración del archivo no es válida.");
  const settings = { ...empty.settings, ...candidate.settings };
  for (const key of ["productCategories", "expenseCategories", "baseUnits", "presentations"] as const) {
    const value = settings[key];
    if (!Array.isArray(value) || value.some(item => typeof item !== "string" || !item.trim()))
      throw new Error("La configuración contiene catálogos no válidos.");
    const normalized = value.map(item => item.trim().toLocaleLowerCase("es"));
    if (new Set(normalized).size !== normalized.length)
      throw new Error("La configuración contiene opciones duplicadas.");
    settings[key] = value.map(item => item.trim());
  }
  if (JSON.stringify(value).length > 2_000_000)
    throw new Error("El archivo requiere una migración por lotes antes de importarlo.");
  return { ...candidate, settings } as AppState;
}

/** Conservative import: preserve both sources, never merge conflicting financial histories. */
export function canImportInto(state: AppState): boolean {
  return !state.products.length && !state.suppliers.length && !state.clients.length && !state.entries.length &&
    !state.sales.length && !state.orders.length && !state.cashMovements.length && !state.clientPayments.length &&
    !state.supplierPayments.length && !state.expenses.length && !state.cashCounts.length && !state.exchangeRates.length;
}
import { describe, expect, it } from "vitest";
import { createEmptyState } from "@/lib/demo-data";
import { canImportInto, parseSharedState, validateImport } from "@/lib/shared-state";

describe("Importación inicial del negocio compartido", () => {
  it("acepta una copia real completa y conserva su versión", () => {
    const state = createEmptyState();
    expect(validateImport(state)).toEqual(state);
    expect(parseSharedState({ state, version: 7 })).toEqual({ state, version: 7 });
  });

  it("rechaza demostraciones e identificadores duplicados", () => {
    expect(() => validateImport({ ...createEmptyState(), mode: "demo" })).toThrow(
      "no demostraciones",
    );
    const state = createEmptyState();
    state.cashBoxes.push({ ...state.cashBoxes[0]!, id: "caja-1" });
    expect(() => validateImport(state)).toThrow("duplicados");
  });

  it("solo permite importar cuando no hay historial comercial", () => {
    const state = createEmptyState();
    expect(canImportInto(state)).toBe(true);
    state.clients.push({
      id: "cliente-real",
      name: "Cliente real",
      type: "mayorista",
      phone: "",
      notes: "",
      createdAt: "2027-01-01T00:00:00.000Z",
    });
    expect(canImportInto(state)).toBe(false);
  });
});

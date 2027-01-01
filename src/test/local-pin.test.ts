import { webcrypto } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearLocalPinFailures,
  createLocalPinRecord,
  getLocalPinLockoutMs,
  parseLocalPinRecord,
  recordLocalPinFailure,
  readLocalPin,
  removeStoredLocalPin,
  verifyLocalPin,
  writeLocalPin,
} from "@/lib/local-pin";

vi.stubGlobal("crypto", webcrypto);

afterAll(() => vi.unstubAllGlobals());

describe("PIN local de seis dígitos", () => {
  beforeEach(() => window.localStorage.clear());


  it("aplica bloqueo progresivo tras cinco intentos fallidos y lo conserva al recargar", () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      recordLocalPinFailure("geuris-id", 1_000);
    }
    expect(getLocalPinLockoutMs("geuris-id", 1_000)).toBe(0);
    const fifth = recordLocalPinFailure("geuris-id", 1_000);
    expect(fifth.lockedUntil).toBe(61_000);
    expect(getLocalPinLockoutMs("geuris-id", 31_000)).toBe(30_000);
    expect(getLocalPinLockoutMs("geuris-id", 61_000)).toBe(0);
  });

  it("eleva el bloqueo tras diez y quince fallos y se limpia con un PIN correcto", () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const state = recordLocalPinFailure("yanitza-id", 100_000 + attempt * 300_000);
      if (attempt === 9) expect(state.lockedUntil).toBe(100_000 + 9 * 300_000 + 5 * 60_000);
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const state = recordLocalPinFailure("yanitza-id", 10_000_000 + attempt * 1_000_000);
      if (attempt === 4) expect(state.lockedUntil).toBe(10_000_000 + 4 * 1_000_000 + 15 * 60_000);
    }
    clearLocalPinFailures("yanitza-id");
    expect(getLocalPinLockoutMs("yanitza-id", 20_000_000)).toBe(0);
  });

  it("rechaza valores que no tienen exactamente seis dígitos", async () => {
    await expect(createLocalPinRecord("12345")).rejects.toThrow("seis dígitos");
    await expect(createLocalPinRecord("1234567")).rejects.toThrow("seis dígitos");
    await expect(createLocalPinRecord("12a456")).rejects.toThrow("seis dígitos");
  });

  it("verifica el PIN correcto y rechaza otro sin guardar el número original", async () => {
    const record = await createLocalPinRecord("123456");

    expect(await verifyLocalPin("123456", record)).toBe(true);
    expect(await verifyLocalPin("654321", record)).toBe(false);
    expect(JSON.stringify(record)).not.toContain("123456");
    expect(record.salt).not.toBe(record.hash);
  });

  it("mantiene registros independientes para Geuris y Yanitza", async () => {
    const record = await createLocalPinRecord("112233");
    writeLocalPin("geuris-id", record);

    expect(readLocalPin("geuris-id")).toEqual(record);
    expect(readLocalPin("yanitza-id")).toBeNull();

    removeStoredLocalPin("geuris-id");
    expect(readLocalPin("geuris-id")).toBeNull();
  });

  it("descarta un registro incompleto o manipulado", () => {
    expect(parseLocalPinRecord("no-es-json")).toBeNull();
    expect(parseLocalPinRecord(JSON.stringify({ version: 1, salt: "abc" }))).toBeNull();
  });
});

import { webcrypto } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createLocalPinRecord,
  parseLocalPinRecord,
  readLocalPin,
  removeStoredLocalPin,
  verifyLocalPin,
  writeLocalPin,
} from "@/lib/local-pin";

vi.stubGlobal("crypto", webcrypto);

afterAll(() => vi.unstubAllGlobals());

describe("PIN local de seis dígitos", () => {
  beforeEach(() => window.localStorage.clear());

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

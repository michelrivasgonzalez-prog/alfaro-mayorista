import { validateImport } from "./shared-state";
import type { AppState } from "./types";

export interface PendingOperation {
  userId: string;
  next: AppState;
  operation: string;
  requestId: string;
  expectedVersion: number;
  entityId: string | null;
  reason: string | null;
}

function storageKey(userId: string): string {
  return `alfaro.pending-operation.v1.${userId}`;
}

export function readPendingOperation(userId: string): PendingOperation | null {
  const key = storageKey(userId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingOperation>;
    if (
      value.userId !== userId ||
      typeof value.operation !== "string" ||
      !value.operation.trim() ||
      typeof value.requestId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(value.requestId) ||
      !Number.isInteger(value.expectedVersion) ||
      (value.expectedVersion ?? -1) < 0 ||
      (value.entityId !== null && typeof value.entityId !== "string") ||
      (value.reason !== null && typeof value.reason !== "string")
    ) {
      throw new Error("La operación pendiente local no es válida.");
    }
    return {
      userId,
      next: validateImport(value.next),
      operation: value.operation,
      requestId: value.requestId,
      expectedVersion: value.expectedVersion as number,
      entityId: value.entityId ?? null,
      reason: value.reason ?? null,
    };
  } catch {
    window.localStorage.removeItem(key);
    return null;
  }
}

export function writePendingOperation(pending: PendingOperation): void {
  window.localStorage.setItem(storageKey(pending.userId), JSON.stringify(pending));
}

export function clearPendingOperation(userId: string): void {
  window.localStorage.removeItem(storageKey(userId));
}

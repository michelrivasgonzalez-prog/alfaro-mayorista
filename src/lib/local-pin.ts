const PIN_PATTERN = /^\d{6}$/;
const KEY_PREFIX = "alfaro.local-pin.v1.";
export const LOCAL_PIN_ITERATIONS = 210_000;

export interface LocalPinRecord {
  version: 1;
  iterations: number;
  salt: string;
  hash: string;
}

export function isSixDigitPin(value: string): boolean {
  return PIN_PATTERN.test(value);
}

function assertSixDigitPin(value: string): void {
  if (!isSixDigitPin(value)) throw new Error("El PIN debe tener exactamente seis dígitos.");
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function derivePinHash(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

export async function createLocalPinRecord(pin: string): Promise<LocalPinRecord> {
  assertSixDigitPin(pin);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return {
    version: 1,
    iterations: LOCAL_PIN_ITERATIONS,
    salt: toBase64(salt),
    hash: await derivePinHash(pin, salt, LOCAL_PIN_ITERATIONS),
  };
}

export function parseLocalPinRecord(value: string | null): LocalPinRecord | null {
  if (!value) return null;
  try {
    const candidate = JSON.parse(value) as Partial<LocalPinRecord>;
    if (
      candidate.version !== 1 ||
      candidate.iterations !== LOCAL_PIN_ITERATIONS ||
      typeof candidate.salt !== "string" ||
      typeof candidate.hash !== "string"
    ) {
      return null;
    }
    return candidate as LocalPinRecord;
  } catch {
    return null;
  }
}

export async function verifyLocalPin(pin: string, record: LocalPinRecord): Promise<boolean> {
  if (!isSixDigitPin(pin)) return false;
  const candidate = await derivePinHash(pin, fromBase64(record.salt), record.iterations);
  if (candidate.length !== record.hash.length) return false;
  let difference = 0;
  for (let index = 0; index < candidate.length; index += 1) {
    difference |= candidate.charCodeAt(index) ^ record.hash.charCodeAt(index);
  }
  return difference === 0;
}

export function readLocalPin(userId: string): LocalPinRecord | null {
  return parseLocalPinRecord(window.localStorage.getItem(`${KEY_PREFIX}${userId}`));
}

export function writeLocalPin(userId: string, record: LocalPinRecord): void {
  window.localStorage.setItem(`${KEY_PREFIX}${userId}`, JSON.stringify(record));
}

export function removeStoredLocalPin(userId: string): void {
  window.localStorage.removeItem(`${KEY_PREFIX}${userId}`);
}

const ATTEMPT_PREFIX = "alfaro.local-pin-attempts.v1.";

export interface LocalPinAttemptState {
  failures: number;
  lockedUntil: number;
}

function readAttemptState(userId: string): LocalPinAttemptState {
  try {
    const raw = window.localStorage.getItem(`${ATTEMPT_PREFIX}${userId}`);
    if (!raw) return { failures: 0, lockedUntil: 0 };
    const value = JSON.parse(raw) as Partial<LocalPinAttemptState>;
    if (
      !Number.isSafeInteger(value.failures) ||
      (value.failures ?? -1) < 0 ||
      !Number.isFinite(value.lockedUntil) ||
      (value.lockedUntil ?? -1) < 0
    ) {
      return { failures: 0, lockedUntil: 0 };
    }
    return { failures: value.failures!, lockedUntil: value.lockedUntil! };
  } catch {
    return { failures: 0, lockedUntil: 0 };
  }
}

export function getLocalPinLockoutMs(userId: string, now = Date.now()): number {
  return Math.max(0, readAttemptState(userId).lockedUntil - now);
}

/** Local deterrence only; Supabase authentication remains the actual security boundary. */
export function recordLocalPinFailure(userId: string, now = Date.now()): LocalPinAttemptState {
  const current = readAttemptState(userId);
  if (current.lockedUntil > now) return current;
  const failures = current.failures + 1;
  const duration =
    failures >= 15 ? 15 * 60_000 : failures >= 10 ? 5 * 60_000 : failures >= 5 ? 60_000 : 0;
  const next = { failures, lockedUntil: duration ? now + duration : 0 };
  try {
    window.localStorage.setItem(`${ATTEMPT_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // A local PIN must never prevent the authenticated account from remaining usable.
  }
  return next;
}

export function clearLocalPinFailures(userId: string): void {
  try {
    window.localStorage.removeItem(`${ATTEMPT_PREFIX}${userId}`);
  } catch {
    // Best effort; the account password still protects access to the business.
  }
}

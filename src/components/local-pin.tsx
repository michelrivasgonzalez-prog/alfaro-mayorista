import { LockKeyhole, ShieldCheck } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { LoadingScreen, getErrorMessage } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  clearLocalPinFailures,
  createLocalPinRecord,
  getLocalPinLockoutMs,
  readLocalPin,
  recordLocalPinFailure,
  removeStoredLocalPin,
  verifyLocalPin,
  writeLocalPin,
  type LocalPinRecord,
} from "@/lib/local-pin";

interface LocalPinContextValue {
  pinEnabled: boolean;
  locked: boolean;
  setPin: (pin: string, currentPin?: string) => Promise<void>;
  removePin: (currentPin: string) => Promise<void>;
  unlock: (pin: string) => Promise<void>;
  lock: () => void;
  resetPinWithPassword: (password: string) => Promise<void>;
}

const LocalPinContext = createContext<LocalPinContextValue | null>(null);

export function LocalPinProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [checked, setChecked] = useState(false);
  const [record, setRecord] = useState<LocalPinRecord | null>(null);
  const [locked, setLocked] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);

  useEffect(() => {
    setChecked(false);
    setReadError(null);
    try {
      const saved = readLocalPin(userId);
      setRecord(saved);
      setLocked(saved !== null);
    } catch {
      setRecord(null);
      setLocked(false);
      setReadError(
        "Este navegador no permite comprobar el PIN local. La sesión administrativa sigue protegiendo los datos.",
      );
    } finally {
      setChecked(true);
    }
  }, [userId]);

  const value = useMemo<LocalPinContextValue>(
    () => ({
      pinEnabled: record !== null,
      locked,
      setPin: async (pin, currentPin) => {
        if (record && (!(currentPin ?? "") || !(await verifyLocalPin(currentPin ?? "", record)))) {
          throw new Error("El PIN actual no es correcto.");
        }
        const next = await createLocalPinRecord(pin);
        writeLocalPin(userId, next);
        setRecord(next);
        setLocked(false);
      },
      removePin: async (currentPin) => {
        if (!record || !(await verifyLocalPin(currentPin, record))) {
          throw new Error("Escribe el PIN actual correcto para quitarlo.");
        }
        removeStoredLocalPin(userId);
        clearLocalPinFailures(userId);
        setRecord(null);
        setLocked(false);
      },
      unlock: async (pin) => {
        if (!record || !(await verifyLocalPin(pin, record)))
          throw new Error("El PIN no es correcto.");
        setLocked(false);
      },
      lock: () => {
        if (record) setLocked(true);
      },
      resetPinWithPassword: async (password) => {
        const { data: userData } = await supabase.auth.getUser();
        const email = userData.user?.email;
        if (!email || userData.user?.id !== userId) throw new Error("Vuelve a iniciar sesión.");
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error("La contraseña no es correcta. El PIN local no se ha quitado.");
        removeStoredLocalPin(userId);
        clearLocalPinFailures(userId);
        setRecord(null);
        setLocked(false);
      },
    }),
    [locked, record, userId],
  );

  return (
    <LocalPinContext.Provider value={value}>
      {!checked ? <LoadingScreen /> : null}
      {checked && locked ? <LocalPinUnlock userId={userId} /> : null}
      {checked && !locked ? children : null}
      {readError && checked && !locked ? (
        <p className="sr-only" role="alert">
          {readError}
        </p>
      ) : null}
    </LocalPinContext.Provider>
  );
}

function LocalPinUnlock({ userId }: { userId: string }) {
  const { unlock, resetPinWithPassword } = useLocalPin();
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      if (resetting) {
        await resetPinWithPassword(password);
      } else {
        const remaining = getLocalPinLockoutMs(userId);
        if (remaining > 0) {
          throw new Error(
            `Demasiados intentos. Vuelve a probar en ${Math.ceil(remaining / 1000)} segundos.`,
          );
        }
        try {
          await unlock(pin);
          clearLocalPinFailures(userId);
        } catch (cause) {
          const attempt = recordLocalPinFailure(userId);
          if (attempt.lockedUntil > Date.now()) {
            throw new Error(
              `PIN incorrecto. Bloqueo temporal de ${Math.ceil((attempt.lockedUntil - Date.now()) / 1000)} segundos.`,
            );
          }
          throw cause;
        }
      }
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm shadow-md">
        <CardHeader className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            {resetting ? <ShieldCheck className="h-6 w-6" /> : <LockKeyhole className="h-6 w-6" />}
          </div>
          <CardTitle>{resetting ? "Restablecer PIN local" : "Desbloquear AlFaro"}</CardTitle>
          <CardDescription>
            {resetting
              ? "Confirma tu contraseña administrativa para quitar el PIN de este dispositivo."
              : "Escribe tu PIN personal de seis dígitos para continuar en este dispositivo."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {resetting ? (
              <div className="space-y-2">
                <Label htmlFor="pin-reset-password">Contraseña administrativa</Label>
                <Input
                  id="pin-reset-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoFocus
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="local-pin-unlock">PIN de seis dígitos</Label>
                <Input
                  id="local-pin-unlock"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  className="text-center text-2xl tracking-[0.5em]"
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  required
                  autoFocus
                />
              </div>
            )}
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Comprobando…" : resetting ? "Quitar PIN y entrar" : "Desbloquear"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => {
                setResetting((current) => !current);
                setError(null);
              }}
            >
              {resetting ? "Volver al PIN" : "He olvidado el PIN"}
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Este bloqueo es local y no sustituye tu sesión segura ni los permisos del negocio.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

export function useLocalPin(): LocalPinContextValue {
  const context = useContext(LocalPinContext);
  if (!context) throw new Error("useLocalPin debe usarse dentro de LocalPinProvider.");
  return context;
}

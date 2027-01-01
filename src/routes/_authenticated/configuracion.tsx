import { createFileRoute } from "@tanstack/react-router";
import { Cloud, Download, KeyRound, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { PageHeader, SectionCard, getErrorMessage } from "@/components/common";
import { useLocalPin } from "@/components/local-pin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { canImportInto } from "@/lib/shared-state";
import { useBusiness } from "@/lib/store";

const LEGACY_STORAGE_KEY = "alfaro-mayorista-state-v1";

export const Route = createFileRoute("/_authenticated/configuracion")({
  head: () => ({
    meta: [
      { title: "Configuración · AlFaro Mayorista" },
      { name: "description", content: "Sincronización, PIN local e importación segura de datos." },
      { property: "og:title", content: "Configuración · AlFaro Mayorista" },
      { property: "og:description", content: "Control de acceso y datos compartidos del negocio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ConfigurationPage,
});

function ConfigurationPage() {
  const { state, currentUser, connected, ready, hasPending, refresh, retryPending, importState } =
    useBusiness();
  const { pinEnabled, setPin, removePin, lock } = useLocalPin();
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pinPending, setPinPending] = useState(false);
  const [importing, setImporting] = useState(false);
  const [legacyAvailable, setLegacyAvailable] = useState(false);
  const importAllowed = canImportInto(state);

  useEffect(() => {
    setLegacyAvailable(window.localStorage.getItem(LEGACY_STORAGE_KEY) !== null);
  }, []);

  async function savePin(event: FormEvent) {
    event.preventDefault();
    if (newPin !== confirmation) {
      toast.error("La confirmación no coincide con el nuevo PIN.");
      return;
    }
    setPinPending(true);
    try {
      await setPin(newPin, pinEnabled ? currentPin : undefined);
      setCurrentPin("");
      setNewPin("");
      setConfirmation("");
      toast.success(
        pinEnabled ? "PIN actualizado en este dispositivo." : "PIN creado en este dispositivo.",
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPinPending(false);
    }
  }

  async function removeCurrentPin() {
    setPinPending(true);
    try {
      await removePin(currentPin);
      setCurrentPin("");
      toast.success("PIN local eliminado. Tu cuenta sigue protegida por su contraseña.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPinPending(false);
    }
  }

  async function importValue(value: unknown) {
    setImporting(true);
    try {
      await importState(value);
      toast.success("Datos importados una sola vez. La copia de origen se conserva.");
    } finally {
      setImporting(false);
    }
  }

  async function importLegacyCopy() {
    try {
      const saved = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!saved) throw new Error("Ya no hay una copia local de AlFaro en este navegador.");
      await importValue(JSON.parse(saved) as unknown);
    } catch (error) {
      if (error instanceof SyntaxError) {
        toast.error("La copia local no contiene un archivo válido.");
      } else {
        toast.error(getErrorMessage(error));
      }
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000)
        throw new Error("El archivo supera 2 MB y requiere una migración por lotes.");
      await importValue(JSON.parse(await file.text()) as unknown);
    } catch (error) {
      if (error instanceof SyntaxError) {
        toast.error("El archivo seleccionado no es JSON válido.");
      } else {
        toast.error(getErrorMessage(error));
      }
    } finally {
      event.target.value = "";
    }
  }

  return (
    <div>
      <PageHeader
        title="Configuración"
        description="Acceso familiar, sincronización entre dispositivos y protección local."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Cuenta y datos compartidos"
          description="Geuris y Yanitza trabajan sobre el mismo negocio con permisos administrativos iguales."
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={ready ? "default" : "destructive"}>
                {ready ? "Acceso administrativo verificado" : "Acceso no verificado"}
              </Badge>
              <Badge variant="outline">
                {connected ? "Sincronización activa" : "Sincronización no conectada"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Sesión actual: <strong className="text-foreground">{currentUser}</strong>. Cada
              operación guarda el usuario y la fecha.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void refresh()}>
                <RefreshCw /> Actualizar datos
              </Button>
              {hasPending ? (
                <Button
                  type="button"
                  onClick={() => {
                    void retryPending().catch((error: unknown) =>
                      toast.error(getErrorMessage(error)),
                    );
                  }}
                >
                  <Cloud /> Reintentar guardado
                </Button>
              ) : null}
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="PIN de este dispositivo"
          description="Seis dígitos para desbloquear la vista local. No sustituye el correo y la contraseña."
        >
          <form onSubmit={savePin} className="space-y-4">
            {pinEnabled ? (
              <PinInput
                id="current-local-pin"
                label="PIN actual"
                value={currentPin}
                onChange={setCurrentPin}
                autoComplete="off"
              />
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <PinInput
                id="new-local-pin"
                label={pinEnabled ? "Nuevo PIN" : "PIN de seis dígitos"}
                value={newPin}
                onChange={setNewPin}
                autoComplete="new-password"
              />
              <PinInput
                id="confirm-local-pin"
                label="Confirmar PIN"
                value={confirmation}
                onChange={setConfirmation}
                autoComplete="new-password"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pinPending}>
                <KeyRound /> {pinPending ? "Guardando…" : pinEnabled ? "Cambiar PIN" : "Crear PIN"}
              </Button>
              {pinEnabled ? (
                <>
                  <Button type="button" variant="outline" onClick={lock}>
                    <LockKeyhole /> Bloquear ahora
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={pinPending || !currentPin}
                    onClick={() => void removeCurrentPin()}
                  >
                    Quitar PIN
                  </Button>
                </>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              El PIN se guarda como un resumen cifrado con sal única; no se guarda el número
              escrito.
            </p>
          </form>
        </SectionCard>

        <SectionCard
          title="Importar datos heredados"
          description="Solo disponible cuando el negocio compartido está vacío. Nunca combina historiales ni borra el origen."
          className="lg:col-span-2"
        >
          {importAllowed ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Puedes traer la copia que guardaba la versión anterior en este navegador o elegir
                una copia JSON. Revisa el contenido antes de importar.
              </p>
              <div className="flex flex-wrap items-end gap-3">
                {legacyAvailable ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={importing}
                    onClick={() => void importLegacyCopy()}
                  >
                    <Download /> {importing ? "Importando…" : "Importar copia de este navegador"}
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No hay una copia local antigua en este navegador.
                  </p>
                )}
                <div className="space-y-2">
                  <Label htmlFor="legacy-json">Archivo JSON de AlFaro</Label>
                  <Input
                    id="legacy-json"
                    type="file"
                    accept="application/json,.json"
                    disabled={importing}
                    onChange={(event) => void importFile(event)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-lg border bg-secondary p-4 text-sm text-secondary-foreground">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                La importación inicial está bloqueada porque ya existen datos compartidos. Esto
                evita duplicar productos, pagos o documentos.
              </p>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

function PinInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete={autoComplete}
        pattern="[0-9]{6}"
        minLength={6}
        maxLength={6}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
        required
      />
    </div>
  );
}

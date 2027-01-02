import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import {
  addCashBox,
  addClient,
  addProduct,
  addSupplier,
  allocateSupplierAdvance,
  annulEntry,
  commitEntry,
  commitOrder,
  commitSale,
  confirmEntry,
  deliverOrder,
  recordCashCount,
  registerClientPayment,
  registerExpense,
  registerManualCashMovement,
  registerSupplierPayment,
  registerSupplierAdvance,
  saveEntryDraft,
  setCashBoxActive,
  setDefaultCashBox,
  setProductActive,
  updateExchangeRate,
  updateOrderStatus,
  updateProduct,
  type EntryConfirmationInput,
  type EntryDraftInput,
  type EntryInput,
  type OrderInput,
  type ProductDetailsInput,
  type ProductInput,
  type SaleInput,
} from "./business";
import { createEmptyState, LOCAL_USER } from "./demo-data";
import type { AppState, CashMovementType, Client, Currency, OrderStatus, Supplier } from "./types";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { canImportInto, parseSharedState, validateImport } from "./shared-state";
import {
  clearPendingOperation,
  readPendingOperation,
  writePendingOperation,
  type PendingOperation,
} from "./pending-operation";

interface BusinessActions {
  updateCatalog: (key: keyof BusinessCatalogs, values: string[]) => Promise<void>;
  addProduct: (input: ProductInput) => Promise<void>;
  updateProduct: (productId: string, input: ProductDetailsInput) => Promise<void>;
  setProductActive: (productId: string, active: boolean) => Promise<void>;
  addSupplier: (input: Pick<Supplier, "name" | "phone" | "notes">) => Promise<void>;
  addClient: (input: Pick<Client, "name" | "type" | "phone" | "notes">) => Promise<void>;
  createEntry: (input: EntryInput) => Promise<string>;
  saveEntryDraft: (input: EntryDraftInput, entryId?: string) => Promise<string>;
  confirmEntry: (
    entryId: string,
    confirmation: EntryConfirmationInput,
    draft?: EntryDraftInput,
  ) => Promise<string>;
  annulEntry: (entryId: string, reason: string, createdBy: string) => Promise<void>;
  createSale: (input: SaleInput) => Promise<string>;
  createOrder: (input: OrderInput) => Promise<string>;
  deliverOrder: (input: {
    orderId: string;
    quantities: Record<string, number>;
    paidAmount: number;
    discount: number;
    boxId: string;
    date: string;
    createdBy: string;
  }) => Promise<string>;
  updateOrderStatus: (orderId: string, status: Extract<OrderStatus, "cancelado">) => Promise<void>;
  registerClientPayment: (input: {
    clientId: string;
    saleId: string;
    amount: number;
    boxId: string;
    date: string;
    notes: string;
    createdBy: string;
  }) => Promise<void>;
  registerSupplierPayment: (input: {
    supplierId: string;
    entryId: string;
    amount: number;
    boxId: string;
    date: string;
    notes: string;
    createdBy: string;
  }) => Promise<void>;
  registerSupplierAdvance: (input: {
    supplierId: string;
    currency: Currency;
    amount: number;
    boxId: string;
    date: string;
    notes: string;
    createdBy: string;
  }) => Promise<void>;
  allocateSupplierAdvance: (paymentId: string, entryId: string, amount: number) => Promise<void>;
  registerExpense: (input: {
    date: string;
    category: string;
    description: string;
    currency: Currency;
    amount: number;
    boxId: string;
    createdBy: string;
  }) => Promise<void>;
  registerManualCashMovement: (input: {
    date: string;
    type: Extract<CashMovementType, "apertura" | "retiro" | "ingreso" | "egreso" | "ajuste">;
    direction: "entrada" | "salida";
    currency: Currency;
    amount: number;
    boxId: string;
    description: string;
    createdBy: string;
  }) => Promise<void>;
  recordCashCount: (input: {
    boxId: string;
    date: string;
    currency: Currency;
    physicalAmount: number;
    notes: string;
    createdBy: string;
  }) => Promise<void>;
  updateExchangeRate: (rate: number, notes: string) => Promise<void>;
  addCashBox: (name: string) => Promise<void>;
  setDefaultCashBox: (boxId: string) => Promise<void>;
  setCashBoxActive: (boxId: string, active: boolean) => Promise<void>;
}

interface BusinessContextValue {
  state: AppState;
  hydrated: boolean;
  syncing: boolean;
  persistenceError: string | null;
  actions: BusinessActions;
  currentUser: string;
  currentUserId: string;
  ready: boolean;
  connected: boolean;
  refresh: () => Promise<void>;
  retryPending: () => Promise<void>;
  hasPending: boolean;
  importState: (value: unknown) => Promise<void>;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

export function BusinessProvider({
  children,
  user,
  authReady,
}: {
  children: ReactNode;
  user: User | null;
  authReady: boolean;
}) {
  const [state, setState] = useState<AppState>(() => createEmptyState());
  const [hydrated, setHydrated] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [hasPending, setHasPending] = useState(false);
  const stateRef = useRef(state);
  const revisionRef = useRef(0);
  const userIdRef = useRef<string | null>(null);
  const readyRef = useRef(false);
  const busyRef = useRef(false);
  const loadingRef = useRef(false);
  const generation = useRef(0);
  const pendingRef = useRef<PendingOperation | null>(null);

  function replace(next: AppState): void {
    stateRef.current = next;
    setState(next);
  }

  async function refresh(): Promise<void> {
    if (!userIdRef.current || busyRef.current || loadingRef.current) return;
    loadingRef.current = true;
    const ticket = generation.current;
    try {
      const { data, error } = await supabase.rpc("read_shared_business");
      if (ticket !== generation.current) return;
      if (error)
        throw new Error(
          error.code === "42501"
            ? "Esta cuenta no tiene acceso administrativo a AlFaro. Usa uno de los dos correos autorizados y confirma tu correo."
            : "No se pudieron cargar los datos. Comprueba la conexión y pulsa Actualizar.",
        );
      const result = parseSharedState(data);
      revisionRef.current = result.version;
      replace(result.state);
      readyRef.current = true;
      setReady(true);
      if (!pendingRef.current) setPersistenceError(null);
    } catch (error) {
      if (ticket === generation.current)
        setPersistenceError(
          error instanceof Error ? error.message : "No se pudieron cargar los datos.",
        );
    } finally {
      if (ticket === generation.current) {
        loadingRef.current = false;
        setHydrated(true);
      }
    }
  }

  useEffect(() => {
    generation.current += 1;
    userIdRef.current = user?.id ?? null;
    readyRef.current = false;
    loadingRef.current = false;
    busyRef.current = false;
    pendingRef.current = null;
    setHasPending(false);
    setReady(false);
    setConnected(false);
    setPersistenceError(null);
    replace(createEmptyState());
    setHydrated(!user && authReady);
    if (!authReady || !user) return;
    const restored = readPendingOperation(user.id);
    if (restored) {
      pendingRef.current = restored;
      setHasPending(true);
      setPersistenceError(
        "Hay una operación cuyo guardado no se confirmó. Actualiza los datos y pulsa Reintentar guardado; se usará la misma clave para no duplicarla.",
      );
    }
    const ticket = generation.current;
    void refresh();
    void supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (ticket === generation.current)
          setDisplayName(data?.display_name ?? user.email ?? "Administrador");
      });
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribed = false;
    const invalidate = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 200);
    };
    const channel = supabase
      .channel("alfaro-business", { config: { private: true } })
      .on("broadcast", { event: "changed" }, invalidate)
      .subscribe((status) => {
        if (ticket !== generation.current) return;
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") {
          if (subscribed || !readyRef.current) invalidate();
          subscribed = true;
        }
      });
    const online = () => {
      void refresh();
    };
    const offline = () => {
      setConnected(false);
      setPersistenceError("Sin conexión. No se guardarán operaciones hasta recuperar la conexión.");
    };
    const focus = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", focus);
    return () => {
      generation.current += 1;
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [authReady, user?.id]);

  async function sendPending(pending: PendingOperation): Promise<void> {
    const ticket = generation.current;
    const args = {
      p_data: pending.next as unknown as Json,
      p_operation: pending.operation,
      p_request_id: pending.requestId,
      p_expected_version: pending.expectedVersion,
      ...(pending.entityId !== null ? { p_entity_id: pending.entityId } : {}),
      ...(pending.reason !== null ? { p_reason: pending.reason } : {}),
    };
    const { data, error } = await supabase.rpc("save_shared_business", args);
    if (ticket !== generation.current) throw new Error("La sesión cambió; vuelve a entrar.");
    if (error) {
      if (error.code === "40001") {
        pendingRef.current = null;
        clearPendingOperation(pending.userId);
        setHasPending(false);
        throw new Error(
          "Otra sesión cambió los datos. Pulsa Actualizar, revisa los importes y vuelve a confirmar.",
        );
      }
      throw new Error(
        "No se confirmó el guardado. Pulsa Reintentar guardado para comprobar la misma operación sin duplicarla.",
      );
    }
    revisionRef.current = data;
    replace(pending.next);
    pendingRef.current = null;
    clearPendingOperation(pending.userId);
    setHasPending(false);
    setPersistenceError(null);
  }

  async function retryPending(): Promise<void> {
    const pending = pendingRef.current;
    if (!pending || busyRef.current) return;
    busyRef.current = true;
    setSyncing(true);
    try {
      await sendPending(pending);
    } catch (error) {
      setPersistenceError(error instanceof Error ? error.message : "No se pudo guardar.");
      throw error;
    } finally {
      busyRef.current = false;
      setSyncing(false);
    }
    await refresh();
  }

  async function persist(
    next: AppState,
    operation: string,
    entityId: string | null = null,
    reason: string | null = null,
  ): Promise<void> {
    if (!userIdRef.current || !readyRef.current)
      throw new Error("Carga los datos administrativos antes de guardar.");
    if (busyRef.current || loadingRef.current)
      throw new Error("Espera a que termine la operación actual.");
    if (pendingRef.current)
      throw new Error(
        "Hay un guardado pendiente. Usa Reintentar guardado antes de crear otra operación.",
      );
    if (!navigator.onLine)
      throw new Error(
        "No hay conexión. Conserva el formulario abierto y vuelve a intentarlo cuando regrese.",
      );
    busyRef.current = true;
    setSyncing(true);
    const pending: PendingOperation = {
      userId: userIdRef.current,
      next,
      operation,
      entityId,
      reason,
      requestId: crypto.randomUUID(),
      expectedVersion: revisionRef.current,
    };
    writePendingOperation(pending);
    pendingRef.current = pending;
    setHasPending(true);
    try {
      await sendPending(pending);
    } catch (error) {
      setPersistenceError(error instanceof Error ? error.message : "No se pudo guardar.");
      throw error;
    } finally {
      busyRef.current = false;
      setSyncing(false);
    }
    await refresh();
  }

  async function importState(value: unknown): Promise<void> {
    const imported = validateImport(value);
    if (!canImportInto(stateRef.current))
      throw new Error(
        "La base compartida ya tiene datos. No se combinarán automáticamente historiales: requiere revisión para evitar duplicados.",
      );
    await persist(imported, "datos_heredados_importados");
  }

  async function update(
    updater: (current: AppState) => AppState,
    operation: string,
    entityId: string | null = null,
  ): Promise<void> {
    await persist(updater(stateRef.current), operation, entityId);
  }

  const actions: BusinessActions = {
    updateCatalog: async (key, values) => {
      const normalized = values.map(value => value.trim()).filter(Boolean);
      const keys = normalized.map(value => value.toLocaleLowerCase("es"));
      if (!normalized.length) throw new Error("El catálogo debe conservar al menos una opción.");
      if (new Set(keys).size !== keys.length) throw new Error("No se permiten opciones duplicadas.");
      await update(current => ({
        ...current,
        settings: { ...current.settings, [key]: normalized },
      }), "catalogo_actualizado", key);
    },
    addProduct: async (input) => update((current) => addProduct(current, input), "producto_creado"),
    updateProduct: async (productId, input) =>
      update(
        (current) => updateProduct(current, productId, input),
        "producto_actualizado",
        productId,
      ),
    setProductActive: async (productId, active) =>
      update(
        (current) => setProductActive(current, productId, active),
        active ? "producto_activado" : "producto_desactivado",
        productId,
      ),
    addSupplier: async (input) =>
      update((current) => addSupplier(current, input), "proveedor_creado"),
    addClient: async (input) => update((current) => addClient(current, input), "cliente_creado"),
    createEntry: async (input) => {
      const result = commitEntry(stateRef.current, input);
      await persist(result.state, "entrada_confirmada", result.id);
      return result.id;
    },
    saveEntryDraft: async (input, entryId) => {
      const result = saveEntryDraft(stateRef.current, input, entryId);
      await persist(result.state, "entrada_borrador_guardado", result.id);
      return result.id;
    },
    confirmEntry: async (entryId, confirmation, draft) => {
      const result = confirmEntry(stateRef.current, entryId, confirmation, draft);
      await persist(result.state, "entrada_confirmada", result.id);
      return result.id;
    },
    annulEntry: async (entryId, reason, createdBy) => {
      const next = annulEntry(stateRef.current, entryId, reason, createdBy);
      await persist(next, "entrada_anulada", entryId, reason);
    },
    createSale: async (input) => {
      const result = commitSale(stateRef.current, input);
      await persist(result.state, "venta_confirmada", result.id);
      return result.id;
    },
    createOrder: async (input) => {
      const result = commitOrder(stateRef.current, input);
      await persist(result.state, "pedido_creado", result.id);
      return result.id;
    },
    deliverOrder: async (input) => {
      const result = deliverOrder(stateRef.current, input);
      await persist(result.state, "pedido_despachado", input.orderId);
      return result.id;
    },
    updateOrderStatus: async (orderId, status) =>
      update((current) => updateOrderStatus(current, orderId, status), `pedido_${status}`, orderId),
    registerClientPayment: async (input) =>
      update((current) => registerClientPayment(current, input), "abono_cliente", input.saleId),
    registerSupplierPayment: async (input) =>
      update((current) => registerSupplierPayment(current, input), "pago_proveedor", input.entryId),
    registerSupplierAdvance: async (input) =>
      update((current) => registerSupplierAdvance(current, input), "anticipo_proveedor"),
    allocateSupplierAdvance: async (paymentId, entryId, amount) =>
      update(
        (current) => allocateSupplierAdvance(current, { paymentId, entryId, amount }),
        "anticipo_asignado",
        entryId,
      ),
    registerExpense: async (input) =>
      update((current) => registerExpense(current, input), "gasto_registrado"),
    registerManualCashMovement: async (input) =>
      update((current) => registerManualCashMovement(current, input), `caja_${input.type}`),
    recordCashCount: async (input) =>
      update((current) => recordCashCount(current, input), "arqueo_registrado"),
    updateExchangeRate: async (rate, notes) =>
      update(
        (current) =>
          updateExchangeRate(current, rate, notes, displayName || user?.email || LOCAL_USER),
        "tasa_actualizada",
      ),
    addCashBox: async (name) => update((current) => addCashBox(current, name), "caja_creada"),
    setDefaultCashBox: async (boxId) =>
      update((current) => setDefaultCashBox(current, boxId), "caja_predeterminada", boxId),
    setCashBoxActive: async (boxId, active) =>
      update(
        (current) => setCashBoxActive(current, boxId, active),
        active ? "caja_activada" : "caja_desactivada",
        boxId,
      ),
  };

  return (
    <BusinessContext.Provider
      value={{
        state,
        hydrated,
        syncing,
        persistenceError,
        actions,
        currentUser: displayName || user?.email || "Usuario",
        currentUserId: user?.id ?? "",
        ready,
        connected,
        refresh,
        retryPending,
        hasPending,
        importState,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness(): BusinessContextValue {
  const context = useContext(BusinessContext);
  if (!context) throw new Error("useBusiness debe usarse dentro de BusinessProvider.");
  return context;
}

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
  updateExchangeRate,
  updateOrderStatus,
  type EntryConfirmationInput,
  type EntryDraftInput,
  type EntryInput,
  type OrderInput,
  type ProductInput,
  type SaleInput,
} from "./business";
import { createEmptyState } from "./demo-data";
import type {
  AppState,
  CashMovementType,
  Client,
  Currency,
  OrderStatus,
  Supplier,
} from "./types";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

interface BusinessActions {
  addProduct: (input: ProductInput) => Promise<void>;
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
  updateOrderStatus: (
    orderId: string,
    status: Extract<OrderStatus, "confirmado" | "cancelado">,
  ) => Promise<void>;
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
}

interface BusinessContextValue {
  state: AppState;
  hydrated: boolean;
  syncing: boolean;
  persistenceError: string | null;
  actions: BusinessActions;
  currentUser: string;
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
  const stateRef = useRef(state);
  const revisionRef = useRef(0);
  const userIdRef = useRef<string | null>(null);

  function replace(next: AppState): void {
    stateRef.current = next;
    setState(next);
  }

  useEffect(() => {
    let cancelled = false;
    const userId = user?.id ?? null;
    userIdRef.current = userId;
    revisionRef.current = 0;
    setPersistenceError(null);

    if (!authReady) {
      setHydrated(false);
      return () => {
        cancelled = true;
      };
    }
    if (!userId) {
      replace(createEmptyState());
      setHydrated(true);
      return () => {
        cancelled = true;
      };
    }

    setHydrated(false);
    async function load() {
      const { data, error } = await supabase
        .from("business_states")
        .select("data,version")
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setPersistenceError("No se pudieron cargar tus datos de Lovable Cloud.");
        setHydrated(true);
        return;
      }
      if (data) {
        revisionRef.current = data.version;
        replace(data.data as unknown as AppState);
        setHydrated(true);
        return;
      }
      const initial = createEmptyState();
      const { data: version, error: saveError } = await supabase.rpc("save_business_state", {
        p_data: initial as unknown as Json,
        p_operation: "inicializar",
        p_expected_version: 0,
      });
      if (cancelled) return;
      if (saveError) {
        setPersistenceError("No se pudo inicializar tu espacio de trabajo.");
      } else {
        revisionRef.current = version;
        replace(initial);
      }
      setHydrated(true);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.id]);

  async function persist(
    next: AppState,
    operation: string,
    entityId: string | null = null,
    reason: string | null = null,
  ): Promise<void> {
    if (!userIdRef.current) throw new Error("Debes iniciar sesión para guardar.");
    setSyncing(true);
    setPersistenceError(null);
    try {
      const args: {
        p_data: Json;
        p_operation: string;
        p_expected_version: number;
        p_entity_id?: string;
        p_reason?: string;
      } = {
        p_data: next as unknown as Json,
        p_operation: operation,
        p_expected_version: revisionRef.current,
      };
      if (entityId !== null) args.p_entity_id = entityId;
      if (reason !== null) args.p_reason = reason;
      const { data, error } = await supabase.rpc("save_business_state", args);
      if (error) throw new Error("No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.");
      revisionRef.current = data;
      replace(next);
    } finally {
      setSyncing(false);
    }
  }

  async function update(
    updater: (current: AppState) => AppState,
    operation: string,
    entityId: string | null = null,
  ): Promise<void> {
    await persist(updater(stateRef.current), operation, entityId);
  }

  const actions: BusinessActions = {
    addProduct: async (input) => update((current) => addProduct(current, input), "producto_creado"),
    addSupplier: async (input) => update((current) => addSupplier(current, input), "proveedor_creado"),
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
      update((current) => updateExchangeRate(current, rate, notes), "tasa_actualizada"),
    addCashBox: async (name) => update((current) => addCashBox(current, name), "gaveta_creada"),
  };

  return (
    <BusinessContext.Provider
      value={{
        state,
        hydrated,
        syncing,
        persistenceError,
        actions,
        currentUser: user?.email ?? "Usuario",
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

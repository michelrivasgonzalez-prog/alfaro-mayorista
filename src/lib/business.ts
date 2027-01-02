import { DEFAULT_BOX_ID, LOCAL_USER } from "./demo-data";
import type {
  AppState,
  CashCount,
  CashMovement,
  CashMovementType,
  Client,
  ClientPayment,
  Currency,
  Expense,
  GoodsEntry,
  Order,
  OrderStatus,
  Product,
  Sale,
  SaleType,
  Supplier,
  SupplierPayment,
} from "./types";

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function nowISO(): string {
  return new Date().toISOString();
}

function clone(state: AppState): AppState {
  return structuredClone(state);
}

function requiredProduct(state: AppState, productId: string): Product {
  const product = state.products.find((item) => item.id === productId);
  if (!product) throw new Error("Selecciona un producto válido.");
  return product;
}

function requiredBox(state: AppState, boxId: string) {
  const box = state.cashBoxes.find((item) => item.id === boxId && item.active);
  if (!box) throw new Error("Selecciona una caja activa.");
  return box;
}

function ensureCashAvailable(
  state: AppState,
  boxId: string,
  currency: Currency,
  amount: number,
): void {
  const balance = getCashBalance(state, currency, boxId);
  if (amount > balance) {
    throw new Error(
      `Saldo insuficiente en caja: hay ${round2(balance)} ${currency} y la salida requiere ${round2(amount)} ${currency}.`,
    );
  }
}

function rateFor(state: AppState, currency: Currency): number {
  if (currency === "CUP") return 1;
  if (state.currentRate <= 0) {
    throw new Error("Configura la tasa USD→CUP antes de operar en USD.");
  }
  return state.currentRate;
}

function validateQuantity(product: Product, quantity: number): void {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("La cantidad debe ser mayor que cero.");
  }
  if (!product.allowFraction && !Number.isInteger(quantity)) {
    throw new Error(
      `${product.name} no admite fraccionar la presentación ${product.presentation}.`,
    );
  }
}

function newMovement(input: {
  boxId: string;
  date: string;
  currency: Currency;
  exchangeRate: number;
  type: CashMovementType;
  direction: "entrada" | "salida";
  amount: number;
  description: string;
  originType: CashMovement["originType"];
  originId: string | null;
  createdBy: string;
}): CashMovement {
  return {
    id: makeId("mov"),
    ...input,
    createdAt: nowISO(),
    reversedBy: null,
  };
}

export interface ProductInput {
  name: string;
  category: string;
  presentation: string;
  baseUnit: string;
  unitsPerPresentation: number;
  allowFraction: boolean;
  priceWholesaleCUP: number;
  priceRetailCUP: number | null;
  supplierId: string | null;
  minStockPresentations: number;
  openingStock: number;
  averageCostCUP: number;
}

export function addProduct(state: AppState, input: ProductInput): AppState {
  if (!input.name.trim()) throw new Error("Escribe el nombre del producto.");
  const presentation = input.presentation.trim() || "unidad";
  const duplicate = state.products.some(
    (product) =>
      product.active &&
      product.name.trim().toLocaleLowerCase("es") === input.name.trim().toLocaleLowerCase("es") &&
      product.presentation.trim().toLocaleLowerCase("es") === presentation.toLocaleLowerCase("es"),
  );
  if (duplicate) throw new Error("Ya existe ese producto con la misma presentación.");
  if (!Number.isFinite(input.unitsPerPresentation) || input.unitsPerPresentation <= 0) {
    throw new Error("La equivalencia base debe ser mayor que cero.");
  }
  if (
    !Number.isFinite(input.openingStock) ||
    !Number.isFinite(input.averageCostCUP) ||
    input.openingStock < 0 ||
    input.averageCostCUP < 0
  ) {
    throw new Error("El stock y el costo no pueden ser negativos.");
  }
  if (
    !Number.isFinite(input.priceWholesaleCUP) ||
    input.priceWholesaleCUP < 0 ||
    (input.priceRetailCUP !== null &&
      (!Number.isFinite(input.priceRetailCUP) || input.priceRetailCUP < 0)) ||
    !Number.isFinite(input.minStockPresentations) ||
    input.minStockPresentations < 0
  ) {
    throw new Error("Revisa los precios y el stock mínimo.");
  }
  if (!input.allowFraction && !Number.isInteger(input.openingStock)) {
    throw new Error("El stock inicial debe ser una presentación completa.");
  }
  const next = clone(state);
  const product: Product = {
    id: makeId("prod"),
    name: input.name.trim(),
    category: input.category.trim() || "Sin categoría",
    presentation,
    baseUnit: input.baseUnit.trim() || "unidad",
    unitsPerPresentation: input.unitsPerPresentation,
    allowFraction: input.allowFraction,
    stockPresentations: input.openingStock,
    averageCostCUP: input.averageCostCUP,
    priceWholesaleCUP: input.priceWholesaleCUP,
    priceRetailCUP: input.priceRetailCUP,
    supplierId: input.supplierId,
    minStockPresentations: input.minStockPresentations,
    active: true,
    createdAt: nowISO(),
  };
  next.products.push(product);
  return next;
}

export type ProductDetailsInput = Omit<ProductInput, "openingStock" | "averageCostCUP">;

export function updateProduct(
  state: AppState,
  productId: string,
  input: ProductDetailsInput,
): AppState {
  const current = state.products.find((item) => item.id === productId);
  if (!current) throw new Error("El producto no existe.");
  if (!input.name.trim()) throw new Error("Escribe el nombre del producto.");
  const presentation = input.presentation.trim() || "unidad";
  const duplicate = state.products.some(
    (product) =>
      product.id !== productId &&
      product.active &&
      product.name.trim().toLocaleLowerCase("es") === input.name.trim().toLocaleLowerCase("es") &&
      product.presentation.trim().toLocaleLowerCase("es") === presentation.toLocaleLowerCase("es"),
  );
  if (duplicate) throw new Error("Ya existe ese producto con la misma presentación.");
  if (!Number.isFinite(input.unitsPerPresentation) || input.unitsPerPresentation <= 0) {
    throw new Error("La equivalencia base debe ser mayor que cero.");
  }
  if (
    !Number.isFinite(input.priceWholesaleCUP) ||
    input.priceWholesaleCUP < 0 ||
    (input.priceRetailCUP !== null &&
      (!Number.isFinite(input.priceRetailCUP) || input.priceRetailCUP < 0)) ||
    !Number.isFinite(input.minStockPresentations) ||
    input.minStockPresentations < 0
  ) {
    throw new Error("Revisa los precios y el stock mínimo.");
  }
  if (!input.allowFraction && !Number.isInteger(current.stockPresentations)) {
    throw new Error("No puedes prohibir fracciones mientras el stock actual sea fraccionado.");
  }
  const next = clone(state);
  const product = next.products.find((item) => item.id === productId);
  if (!product) throw new Error("El producto no existe.");
  Object.assign(product, {
    name: input.name.trim(),
    category: input.category.trim() || "Sin categoría",
    presentation,
    baseUnit: input.baseUnit.trim() || "unidad",
    unitsPerPresentation: input.unitsPerPresentation,
    allowFraction: input.allowFraction,
    priceWholesaleCUP: input.priceWholesaleCUP,
    priceRetailCUP: input.priceRetailCUP,
    supplierId: input.supplierId,
    minStockPresentations: input.minStockPresentations,
  });
  return next;
}

export function setProductActive(state: AppState, productId: string, active: boolean): AppState {
  const next = clone(state);
  const product = next.products.find((item) => item.id === productId);
  if (!product) throw new Error("El producto no existe.");
  product.active = active;
  return next;
}

export function addSupplier(
  state: AppState,
  input: Pick<Supplier, "name" | "phone" | "notes">,
): AppState {
  if (!input.name.trim()) throw new Error("Escribe el nombre del proveedor.");
  const next = clone(state);
  next.suppliers.push({
    id: makeId("sup"),
    name: input.name.trim(),
    phone: input.phone.trim(),
    notes: input.notes.trim(),
    createdAt: nowISO(),
  });
  return next;
}

export function addClient(
  state: AppState,
  input: Pick<Client, "name" | "type" | "phone" | "notes">,
): AppState {
  if (!input.name.trim()) throw new Error("Escribe el nombre del cliente.");
  const next = clone(state);
  next.clients.push({
    id: makeId("cli"),
    name: input.name.trim(),
    type: input.type,
    phone: input.phone.trim(),
    notes: input.notes.trim(),
    createdAt: nowISO(),
  });
  return next;
}

export interface EntryLineInput {
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface EntryDraftInput {
  supplierId: string;
  date: string;
  reference: string;
  currency: Currency;
  notes: string;
  createdBy: string;
  lines: EntryLineInput[];
}

export interface EntryConfirmationInput {
  paidAmount: number;
  boxId: string;
  createdBy: string;
}

export interface EntryInput extends EntryDraftInput, EntryConfirmationInput {}

interface PreparedEntry {
  supplier: Supplier;
  exchangeRate: number;
  lines: GoodsEntry["lines"];
  total: number;
}

function round6(value: number): number {
  return Math.round((value + Number.EPSILON) * 1_000_000) / 1_000_000;
}

function prepareEntry(state: AppState, input: EntryDraftInput, confirming: boolean): PreparedEntry {
  const supplier = state.suppliers.find((item) => item.id === input.supplierId);
  if (!supplier) throw new Error("Selecciona un proveedor.");
  if (!input.date) throw new Error("Indica la fecha de la entrada.");
  if (!input.lines.length) throw new Error("Agrega al menos una línea de producto.");
  const uniqueProducts = new Set(input.lines.map((line) => line.productId));
  if (uniqueProducts.size !== input.lines.length) {
    throw new Error("No repitas el mismo producto en varias líneas de la entrada.");
  }
  const exchangeRate = confirming
    ? rateFor(state, input.currency)
    : input.currency === "CUP"
      ? 1
      : state.currentRate;
  const lines = input.lines.map((line) => {
    const product = requiredProduct(state, line.productId);
    if (!product.active) throw new Error(`${product.name} está inactivo.`);
    validateQuantity(product, line.quantity);
    if (!Number.isFinite(line.unitCost) || line.unitCost <= 0) {
      throw new Error("El costo unitario debe ser mayor que cero.");
    }
    return {
      productId: product.id,
      presentation: product.presentation,
      baseUnit: product.baseUnit,
      unitsPerPresentation: product.unitsPerPresentation,
      baseQuantity: round6(line.quantity * product.unitsPerPresentation),
      quantity: line.quantity,
      unitCost: round2(line.unitCost),
      unitCostCUP: exchangeRate > 0 ? round6(line.unitCost * exchangeRate) : 0,
      total: round2(line.quantity * line.unitCost),
    };
  });
  const total = round2(lines.reduce((sum, line) => sum + line.total, 0));
  if (total <= 0) throw new Error("El total de la entrada debe ser mayor que cero.");
  return { supplier, exchangeRate, lines, total };
}

export function saveEntryDraft(
  state: AppState,
  input: EntryDraftInput,
  entryId?: string,
): { state: AppState; id: string } {
  const prepared = prepareEntry(state, input, false);
  const next = clone(state);
  const existing = entryId ? next.entries.find((item) => item.id === entryId) : undefined;
  if (entryId && !existing) throw new Error("La entrada no existe.");
  if (existing && existing.status !== "borrador") {
    throw new Error("Solo se puede editar una entrada en borrador.");
  }
  const id = existing?.id ?? makeId("ent");
  const values = {
    supplierId: prepared.supplier.id,
    date: input.date,
    reference: input.reference.trim(),
    currency: input.currency,
    exchangeRate: prepared.exchangeRate,
    lines: prepared.lines,
    total: prepared.total,
    notes: input.notes.trim(),
  };
  if (existing) {
    Object.assign(existing, values);
  } else {
    next.entries.push({
      id,
      ...values,
      paidAmount: 0,
      balance: 0,
      status: "borrador",
      createdBy: input.createdBy || LOCAL_USER,
      createdAt: nowISO(),
    });
  }
  return { state: next, id };
}

function applyEntryConfirmation(
  next: AppState,
  entry: GoodsEntry,
  input: EntryConfirmationInput,
): void {
  if (entry.status !== "borrador") {
    throw new Error("La entrada ya fue confirmada o anulada; no se puede repetir la operación.");
  }
  const supplier = next.suppliers.find((item) => item.id === entry.supplierId);
  if (!supplier) throw new Error("El proveedor de la entrada no existe.");
  const exchangeRate = rateFor(next, entry.currency);
  entry.exchangeRate = exchangeRate;
  for (const line of entry.lines) {
    const product = requiredProduct(next, line.productId);
    validateQuantity(product, line.quantity);
    line.unitCostCUP = round6(line.unitCost * exchangeRate);
    const oldValue = product.stockPresentations * product.averageCostCUP;
    const newValue = line.quantity * line.unitCostCUP;
    const newStock = round6(product.stockPresentations + line.quantity);
    product.averageCostCUP = newStock > 0 ? round6((oldValue + newValue) / newStock) : 0;
    product.stockPresentations = newStock;
  }
  entry.total = round2(entry.lines.reduce((sum, line) => sum + line.total, 0));
  const paidAmount = round2(input.paidAmount);
  if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > entry.total) {
    throw new Error("El importe pagado debe estar entre cero y el total.");
  }
  if (paidAmount > 0) {
    requiredBox(next, input.boxId);
    ensureCashAvailable(next, input.boxId, entry.currency, paidAmount);
  }
  entry.paidAmount = paidAmount;
  entry.balance = round2(entry.total - paidAmount);
  entry.status = "confirmada";
  entry.confirmedAt = nowISO();
  if (paidAmount > 0) {
    const paymentId = makeId("pagsup");
    const payment: SupplierPayment = {
      id: paymentId,
      supplierId: supplier.id,
      date: entry.date,
      currency: entry.currency,
      amount: paidAmount,
      boxId: input.boxId,
      allocations: [{ documentId: entry.id, amount: paidAmount }],
      notes: "Pago registrado al confirmar la entrada.",
      createdBy: input.createdBy || LOCAL_USER,
      createdAt: nowISO(),
    };
    next.supplierPayments.push(payment);
    next.cashMovements.push(
      newMovement({
        boxId: input.boxId,
        date: entry.date,
        currency: entry.currency,
        exchangeRate,
        type: "pago_proveedor",
        direction: "salida",
        amount: paidAmount,
        description: `Pago a ${supplier.name} por entrada ${entry.reference || entry.id.slice(-6)}`,
        originType: "proveedor",
        originId: paymentId,
        createdBy: input.createdBy || LOCAL_USER,
      }),
    );
  }
}

export function commitEntry(state: AppState, input: EntryInput): { state: AppState; id: string } {
  const prepared = prepareEntry(state, input, true);
  const next = clone(state);
  const entryId = makeId("ent");
  const entry: GoodsEntry = {
    id: entryId,
    supplierId: prepared.supplier.id,
    date: input.date,
    reference: input.reference.trim(),
    currency: input.currency,
    exchangeRate: prepared.exchangeRate,
    lines: prepared.lines,
    total: prepared.total,
    paidAmount: 0,
    balance: 0,
    notes: input.notes.trim(),
    status: "borrador",
    createdBy: input.createdBy || LOCAL_USER,
    createdAt: nowISO(),
  };
  next.entries.push(entry);
  applyEntryConfirmation(next, entry, input);
  return { state: next, id: entryId };
}

export function confirmEntry(
  state: AppState,
  entryId: string,
  confirmation: EntryConfirmationInput,
  draft?: EntryDraftInput,
): { state: AppState; id: string } {
  const original = state.entries.find((item) => item.id === entryId);
  if (!original) throw new Error("La entrada no existe.");
  if (original.status !== "borrador") {
    throw new Error("La entrada ya fue confirmada o anulada; no se puede repetir la operación.");
  }
  const next = draft ? saveEntryDraft(state, draft, entryId).state : clone(state);
  const entry = next.entries.find((item) => item.id === entryId);
  if (!entry) throw new Error("La entrada no existe.");
  applyEntryConfirmation(next, entry, confirmation);
  return { state: next, id: entryId };
}

export function annulEntry(
  state: AppState,
  entryId: string,
  reason: string,
  createdBy: string,
): AppState {
  const original = state.entries.find((item) => item.id === entryId);
  if (!original) throw new Error("La entrada no existe.");
  if (original.status !== "confirmada") {
    throw new Error("Solo se puede anular una entrada confirmada.");
  }
  if (!reason.trim()) throw new Error("Escribe el motivo de la anulación.");
  const next = clone(state);
  const entry = next.entries.find((item) => item.id === entryId);
  if (!entry) throw new Error("La entrada no existe.");
  for (const line of entry.lines) {
    const product = requiredProduct(next, line.productId);
    const remaining = round6(product.stockPresentations - line.quantity);
    if (remaining < 0) {
      throw new Error(
        `No se puede anular: ${product.name} ya no tiene suficientes existencias para revertir la entrada.`,
      );
    }
    // La anulación retira existencias, pero no reescribe el costo medio que ya se aplicó
    // a ventas posteriores. Mantenerlo evita alterar retrospectivamente esos resultados.
    product.stockPresentations = remaining;
  }
  entry.annulledBalance = entry.balance;
  entry.balance = 0;
  entry.status = "anulada";
  entry.annulledAt = nowISO();
  entry.annulledBy = createdBy || LOCAL_USER;
  entry.annulmentReason = reason.trim();
  return next;
}

export interface SaleInput {
  date: string;
  type: SaleType;
  clientId: string | null;
  currency: Currency;
  paidAmount: number;
  discount: number;
  boxId: string;
  orderId: string | null;
  createdBy: string;
  lines: Array<{ productId: string; quantity: number; unitPrice: number }>;
  clientName?: string;
}

export function commitSale(state: AppState, input: SaleInput): { state: AppState; id: string } {
  if (!input.lines.length) throw new Error("Agrega al menos un producto a la venta.");
  const uniqueProducts = new Set(input.lines.map((line) => line.productId));
  if (uniqueProducts.size !== input.lines.length) {
    throw new Error("No repitas el mismo producto en varias líneas de la venta.");
  }
  requiredBox(state, input.boxId);
  const client = input.clientId ? state.clients.find((item) => item.id === input.clientId) : null;
  if (input.clientId && !client) throw new Error("Selecciona un cliente válido.");
  const exchangeRate = rateFor(state, input.currency);
  const next = clone(state);
  const saleId = makeId("ven");
  let subtotal = 0;
  let costCUP = 0;
  const lines = input.lines.map((line) => {
    const product = requiredProduct(state, line.productId);
    if (!product.active) throw new Error(`${product.name} está inactivo.`);
    validateQuantity(product, line.quantity);
    if (!Number.isFinite(line.unitPrice) || line.unitPrice < 0) {
      throw new Error("El precio no puede ser negativo.");
    }
    const current = next.products.find((item) => item.id === product.id);
    if (!current) throw new Error("El producto no existe.");
    if (input.orderId) {
      const linkedOrder = state.orders.find((item) => item.id === input.orderId);
      const reservedLine = linkedOrder?.lines.find((item) => item.productId === product.id);
      const remainingReserved = reservedLine
        ? round6(reservedLine.quantity - reservedLine.deliveredQuantity)
        : 0;
      if (
        !linkedOrder ||
        !reservedLine ||
        !["confirmado", "parcial"].includes(linkedOrder.status)
      ) {
        throw new Error("El pedido no tiene una reserva activa para este producto.");
      }
      if (line.quantity > remainingReserved) {
        throw new Error("La entrega supera la cantidad reservada pendiente del pedido.");
      }
      if (!next.settings.allowNegativeStock && current.stockPresentations < line.quantity) {
        throw new Error(
          `Existencia física insuficiente para entregar ${product.name}: quedan ${current.stockPresentations} ${product.presentation}(s).`,
        );
      }
    } else if (
      getAvailableStock(state, product.id) < line.quantity &&
      (!next.settings.allowNegativeStock || getReservedQuantity(state, product.id) > 0)
    ) {
      throw new Error(
        `Stock insuficiente para ${product.name}: quedan ${getAvailableStock(state, product.id)} ${product.presentation}(s) disponibles.`,
      );
    }
    current.stockPresentations = round6(current.stockPresentations - line.quantity);
    const total = round2(line.quantity * line.unitPrice);
    const lineCostCUP = round6(line.quantity * current.averageCostCUP);
    subtotal += total;
    costCUP += lineCostCUP;
    return {
      productId: product.id,
      productName: product.name,
      presentation: product.presentation,
      baseUnit: product.baseUnit,
      unitsPerPresentation: product.unitsPerPresentation,
      baseQuantity: round6(line.quantity * product.unitsPerPresentation),
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      unitCostCUP: current.averageCostCUP,
      total,
      costCUP: lineCostCUP,
    };
  });
  subtotal = round2(subtotal);
  const discount = round2(input.discount);
  if (discount < 0 || discount > subtotal) {
    throw new Error("El descuento debe estar entre cero y el subtotal.");
  }
  const total = round2(subtotal - discount);
  const paidAmount = round2(input.paidAmount);
  if (paidAmount < 0 || paidAmount > total) {
    throw new Error("El cobro debe estar entre cero y el total de la venta.");
  }
  const balance = round2(total - paidAmount);
  if (balance > 0 && (input.type !== "mayorista" || !client || client.type !== "mayorista")) {
    throw new Error("El crédito solo está disponible para clientes mayoristas registrados.");
  }
  if (input.orderId) {
    const order = next.orders.find((item) => item.id === input.orderId);
    if (!order || order.status === "cancelado" || order.status === "entregado") {
      throw new Error("El pedido no está disponible para entregar.");
    }
    for (const line of lines) {
      const orderLine = order.lines.find((item) => item.productId === line.productId);
      if (!orderLine) throw new Error("La venta contiene productos fuera del pedido.");
      const remaining = orderLine.quantity - orderLine.deliveredQuantity;
      if (line.quantity > remaining) {
        throw new Error("La entrega supera la cantidad pendiente del pedido.");
      }
      orderLine.deliveredQuantity = round6(orderLine.deliveredQuantity + line.quantity);
    }
    const fullyDelivered = order.lines.every((line) => line.deliveredQuantity >= line.quantity);
    order.status = fullyDelivered ? "entregado" : "parcial";
    order.saleIds.push(saleId);
  }
  const sale: Sale = {
    id: saleId,
    date: input.date,
    type: input.type,
    clientId: client?.id ?? null,
    clientName: client?.name ?? input.clientName?.trim() ?? "Cliente predeterminado",
    currency: input.currency,
    exchangeRate,
    lines,
    subtotal,
    discount,
    total,
    totalCUP: round6(total * exchangeRate),
    costCUP: round6(costCUP),
    paidAmount,
    balance,
    orderId: input.orderId,
    status: "confirmada",
    createdBy: input.createdBy || LOCAL_USER,
    createdAt: nowISO(),
  };
  next.sales.push(sale);
  if (paidAmount > 0) {
    next.cashMovements.push(
      newMovement({
        boxId: input.boxId,
        date: input.date,
        currency: input.currency,
        exchangeRate,
        type: "venta",
        direction: "entrada",
        amount: paidAmount,
        description: `Cobro de venta ${saleId.slice(-6)} · ${sale.clientName}`,
        originType: "venta",
        originId: saleId,
        createdBy: input.createdBy || LOCAL_USER,
      }),
    );
  }
  return { state: next, id: saleId };
}

export interface OrderInput {
  date: string;
  clientId: string | null;
  clientName: string;
  saleType: SaleType;
  currency: Currency;
  notes: string;
  createdBy: string;
  lines: Array<{ productId: string; quantity: number; unitPrice: number }>;
}

export function commitOrder(state: AppState, input: OrderInput): { state: AppState; id: string } {
  if (!input.lines.length) throw new Error("Agrega al menos un producto al pedido.");
  const client = input.clientId ? state.clients.find((item) => item.id === input.clientId) : null;
  if (input.clientId && !client) throw new Error("Selecciona un cliente válido.");
  const clientName = client?.name ?? input.clientName.trim();
  if (!clientName) throw new Error("Escribe un nombre o usa Cliente predeterminado.");
  const uniqueProducts = new Set(input.lines.map((line) => line.productId));
  if (uniqueProducts.size !== input.lines.length) {
    throw new Error("No repitas el mismo producto en varias líneas del pedido.");
  }
  const exchangeRate = rateFor(state, input.currency);
  const next = clone(state);
  const orderId = makeId("ped");
  const lines = input.lines.map((line) => {
    const product = requiredProduct(state, line.productId);
    if (!product.active) throw new Error(`${product.name} está inactivo.`);
    validateQuantity(product, line.quantity);
    if (!Number.isFinite(line.unitPrice) || line.unitPrice < 0) {
      throw new Error("El precio no puede ser negativo ni inválido.");
    }
    return {
      productId: product.id,
      quantity: line.quantity,
      deliveredQuantity: 0,
      unitPrice: line.unitPrice,
    };
  });
  const order: Order = {
    id: orderId,
    date: input.date,
    clientId: client?.id ?? null,
    clientName,
    saleType: input.saleType,
    currency: input.currency,
    exchangeRate,
    lines,
    notes: input.notes.trim(),
    status: "pendiente",
    saleIds: [],
    createdBy: input.createdBy || LOCAL_USER,
    createdAt: nowISO(),
  };
  next.orders.push(order);
  return { state: next, id: orderId };
}

export function updateOrderStatus(
  state: AppState,
  orderId: string,
  status: Extract<OrderStatus, "confirmado" | "cancelado">,
): AppState {
  const next = clone(state);
  const order = next.orders.find((item) => item.id === orderId);
  if (!order) throw new Error("El pedido no existe.");
  if (status === "confirmado") {
    if (order.status !== "pendiente") {
      throw new Error("Solo se puede confirmar un pedido pendiente.");
    }
    for (const line of order.lines) {
      const product = requiredProduct(state, line.productId);
      if (!product.active) throw new Error(`${product.name} está inactivo.`);
      const available = getAvailableStock(state, product.id);
      if (available < line.quantity) {
        throw new Error(
          `No hay existencias disponibles suficientes de ${product.name}: ${available} ${product.presentation}(s) disponibles.`,
        );
      }
    }
  } else {
    if (order.status === "entregado" || order.status === "cancelado") {
      throw new Error("Este pedido ya no se puede cancelar.");
    }
    // Al cancelar un pedido parcial se conserva el historial entregado y se libera
    // únicamente la cantidad que todavía estaba reservada.
  }
  order.status = status;
  return next;
}

export function deliverOrder(
  state: AppState,
  input: {
    orderId: string;
    quantities: Record<string, number>;
    paidAmount: number;
    discount: number;
    boxId: string;
    date: string;
    createdBy: string;
  },
): { state: AppState; id: string } {
  const order = state.orders.find((item) => item.id === input.orderId);
  if (!order) throw new Error("El pedido no existe.");
  if (order.status !== "confirmado" && order.status !== "parcial") {
    throw new Error("Solo se pueden entregar pedidos confirmados con reserva activa.");
  }
  const lines = order.lines.flatMap((line) => {
    const quantity = input.quantities[line.productId] ?? 0;
    if (quantity <= 0) return [];
    return [
      {
        productId: line.productId,
        quantity,
        unitPrice: line.unitPrice,
      },
    ];
  });
  if (!lines.length) throw new Error("Indica al menos una cantidad a entregar.");
  return commitSale(state, {
    date: input.date,
    type: order.saleType,
    clientId: order.clientId,
    currency: order.currency,
    paidAmount: input.paidAmount,
    discount: input.discount,
    boxId: input.boxId,
    orderId: order.id,
    createdBy: input.createdBy,
    lines,
    clientName: order.clientName,
  });
}

export function registerClientPayment(
  state: AppState,
  input: {
    clientId: string;
    saleId: string;
    amount: number;
    boxId: string;
    date: string;
    notes: string;
    createdBy: string;
  },
): AppState {
  const next = clone(state);
  const client = next.clients.find((item) => item.id === input.clientId);
  const sale = next.sales.find((item) => item.id === input.saleId);
  if (!client || !sale || sale.clientId !== client.id) {
    throw new Error("La venta no pertenece al cliente seleccionado.");
  }
  if (sale.status !== "confirmada") throw new Error("La venta está anulada.");
  const amount = round2(input.amount);
  if (amount <= 0 || amount > sale.balance) {
    throw new Error("El abono debe ser mayor que cero y no superar el saldo.");
  }
  requiredBox(next, input.boxId);
  sale.paidAmount = round2(sale.paidAmount + amount);
  sale.balance = round2(sale.balance - amount);
  const payment: ClientPayment = {
    id: makeId("pagcli"),
    clientId: client.id,
    date: input.date,
    currency: sale.currency,
    amount,
    boxId: input.boxId,
    allocations: [{ documentId: sale.id, amount }],
    notes: input.notes.trim(),
    createdBy: input.createdBy || LOCAL_USER,
    createdAt: nowISO(),
  };
  next.clientPayments.push(payment);
  next.cashMovements.push(
    newMovement({
      boxId: input.boxId,
      date: input.date,
      currency: sale.currency,
      exchangeRate: sale.exchangeRate,
      type: "abono_cliente",
      direction: "entrada",
      amount,
      description: `Abono de ${client.name} a venta ${sale.id.slice(-6)}`,
      originType: "cliente",
      originId: payment.id,
      createdBy: input.createdBy || LOCAL_USER,
    }),
  );
  return next;
}

export function registerSupplierPayment(
  state: AppState,
  input: {
    supplierId: string;
    entryId: string;
    amount: number;
    boxId: string;
    date: string;
    notes: string;
    createdBy: string;
  },
): AppState {
  const next = clone(state);
  const supplier = next.suppliers.find((item) => item.id === input.supplierId);
  const entry = next.entries.find((item) => item.id === input.entryId);
  if (!supplier || !entry || entry.supplierId !== supplier.id) {
    throw new Error("La entrada no pertenece al proveedor seleccionado.");
  }
  if (entry.status !== "confirmada") throw new Error("La entrada está anulada.");
  const amount = round2(input.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > entry.balance) {
    throw new Error("El pago debe ser mayor que cero y no superar el saldo.");
  }
  requiredBox(next, input.boxId);
  ensureCashAvailable(next, input.boxId, entry.currency, amount);
  entry.paidAmount = round2(entry.paidAmount + amount);
  entry.balance = round2(entry.balance - amount);
  const payment: SupplierPayment = {
    id: makeId("pagsup"),
    supplierId: supplier.id,
    date: input.date,
    currency: entry.currency,
    amount,
    boxId: input.boxId,
    allocations: [{ documentId: entry.id, amount }],
    notes: input.notes.trim(),
    createdBy: input.createdBy || LOCAL_USER,
    createdAt: nowISO(),
  };
  next.supplierPayments.push(payment);
  next.cashMovements.push(
    newMovement({
      boxId: input.boxId,
      date: input.date,
      currency: entry.currency,
      exchangeRate: entry.exchangeRate,
      type: "pago_proveedor",
      direction: "salida",
      amount,
      description: `Pago a ${supplier.name} por entrada ${entry.id.slice(-6)}`,
      originType: "proveedor",
      originId: payment.id,
      createdBy: input.createdBy || LOCAL_USER,
    }),
  );
  return next;
}

export function registerExpense(
  state: AppState,
  input: {
    date: string;
    category: string;
    description: string;
    currency: Currency;
    amount: number;
    boxId: string;
    createdBy: string;
  },
): AppState {
  if (!input.description.trim()) throw new Error("Describe el gasto.");
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("El gasto debe ser mayor que cero.");
  }
  requiredBox(state, input.boxId);
  const amount = round2(input.amount);
  ensureCashAvailable(state, input.boxId, input.currency, amount);
  const exchangeRate = rateFor(state, input.currency);
  const next = clone(state);
  const expenseId = makeId("gas");
  const expense: Expense = {
    id: expenseId,
    date: input.date,
    category: input.category.trim() || "General",
    description: input.description.trim(),
    currency: input.currency,
    exchangeRate,
    amount,
    amountCUP: round6(amount * exchangeRate),
    boxId: input.boxId,
    createdBy: input.createdBy || LOCAL_USER,
    createdAt: nowISO(),
  };
  next.expenses.push(expense);
  next.cashMovements.push(
    newMovement({
      boxId: input.boxId,
      date: input.date,
      currency: input.currency,
      exchangeRate,
      type: "gasto",
      direction: "salida",
      amount: expense.amount,
      description: `${expense.category}: ${expense.description}`,
      originType: "gasto",
      originId: expenseId,
      createdBy: input.createdBy || LOCAL_USER,
    }),
  );
  return next;
}

export function registerManualCashMovement(
  state: AppState,
  input: {
    date: string;
    type: Extract<CashMovementType, "apertura" | "retiro" | "ingreso" | "egreso" | "ajuste">;
    direction: "entrada" | "salida";
    currency: Currency;
    amount: number;
    boxId: string;
    description: string;
    createdBy: string;
  },
): AppState {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("El importe debe ser mayor que cero.");
  }
  if (!input.description.trim()) throw new Error("Escribe el motivo del movimiento.");
  requiredBox(state, input.boxId);
  const amount = round2(input.amount);
  if (input.direction === "salida") ensureCashAvailable(state, input.boxId, input.currency, amount);
  const exchangeRate = rateFor(state, input.currency);
  const next = clone(state);
  next.cashMovements.push(
    newMovement({
      boxId: input.boxId,
      date: input.date,
      currency: input.currency,
      exchangeRate,
      type: input.type,
      direction: input.direction,
      amount,
      description: input.description.trim(),
      originType: "manual",
      originId: null,
      createdBy: input.createdBy || LOCAL_USER,
    }),
  );
  return next;
}

export function recordCashCount(
  state: AppState,
  input: {
    boxId: string;
    date: string;
    currency: Currency;
    physicalAmount: number;
    notes: string;
    createdBy: string;
  },
): AppState {
  if (input.physicalAmount < 0) throw new Error("El efectivo físico no puede ser negativo.");
  const expected = getCashBalance(state, input.currency, input.boxId);
  const next = clone(state);
  const count: CashCount = {
    id: makeId("arq"),
    boxId: input.boxId,
    date: input.date,
    currency: input.currency,
    expectedAmount: expected,
    physicalAmount: round2(input.physicalAmount),
    difference: round2(input.physicalAmount - expected),
    notes: input.notes.trim(),
    createdBy: input.createdBy || LOCAL_USER,
    createdAt: nowISO(),
  };
  next.cashCounts.push(count);
  return next;
}

export function updateExchangeRate(
  state: AppState,
  rate: number,
  notes: string,
  createdBy = LOCAL_USER,
): AppState {
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error("La tasa debe ser mayor que cero.");
  }
  const next = clone(state);
  const date = nowISO();
  next.currentRate = rate;
  next.exchangeRates.push({
    id: makeId("tasa"),
    rate,
    date,
    notes: notes.trim(),
    createdBy: createdBy || LOCAL_USER,
    createdAt: date,
  });
  return next;
}

export function addCashBox(state: AppState, name: string): AppState {
  const normalized = name.trim().toLocaleLowerCase("es");
  if (!normalized) throw new Error("Escribe el nombre de la caja.");
  if (state.cashBoxes.some((box) => box.name.trim().toLocaleLowerCase("es") === normalized)) {
    throw new Error("Ya existe una caja con ese nombre.");
  }
  const next = clone(state);
  next.cashBoxes.push({
    id: makeId("caja"),
    name: name.trim(),
    isDefault: false,
    active: true,
  });
  return next;
}

export function setDefaultCashBox(state: AppState, boxId: string): AppState {
  const next = clone(state);
  const selected = next.cashBoxes.find((box) => box.id === boxId && box.active);
  if (!selected) throw new Error("Solo una caja activa puede ser predeterminada.");
  for (const box of next.cashBoxes) box.isDefault = box.id === boxId;
  return next;
}

export function setCashBoxActive(state: AppState, boxId: string, active: boolean): AppState {
  const next = clone(state);
  const selected = next.cashBoxes.find((box) => box.id === boxId);
  if (!selected) throw new Error("La caja no existe.");
  if (!active && selected.isDefault) {
    throw new Error("Elige otra caja predeterminada antes de desactivar esta.");
  }
  if (!active && next.cashBoxes.filter((box) => box.active).length === 1) {
    throw new Error("Debe quedar al menos una caja activa.");
  }
  selected.active = active;
  return next;
}

export function getCashBalance(state: AppState, currency: Currency, boxId?: string): number {
  const selectedBoxId =
    boxId ?? state.cashBoxes.find((box) => box.isDefault && box.active)?.id ?? DEFAULT_BOX_ID;
  return round2(
    state.cashMovements
      .filter(
        (movement) =>
          movement.boxId === selectedBoxId &&
          movement.currency === currency &&
          !movement.reversedBy,
      )
      .reduce(
        (sum, movement) =>
          sum + (movement.direction === "entrada" ? movement.amount : -movement.amount),
        0,
      ),
  );
}

export function getInventoryValue(state: AppState): number {
  return round2(
    state.products.reduce(
      (sum, product) => sum + product.stockPresentations * product.averageCostCUP,
      0,
    ),
  );
}

export function getReceivables(state: AppState): Record<Currency, number> {
  const totals: Record<Currency, number> = { CUP: 0, USD: 0 };
  for (const sale of state.sales) {
    if (sale.status === "confirmada") totals[sale.currency] += sale.balance;
  }
  return { CUP: round2(totals.CUP), USD: round2(totals.USD) };
}

export function getPayables(state: AppState): Record<Currency, number> {
  const totals: Record<Currency, number> = { CUP: 0, USD: 0 };
  for (const entry of state.entries) {
    if (entry.status === "confirmada") totals[entry.currency] += entry.balance;
  }
  return { CUP: round2(totals.CUP), USD: round2(totals.USD) };
}

export function getLowStockProducts(state: AppState): Product[] {
  return state.products.filter(
    (product) =>
      product.active && getAvailableStock(state, product.id) <= product.minStockPresentations,
  );
}

export function getClientBalance(state: AppState, clientId: string): Record<Currency, number> {
  const totals: Record<Currency, number> = { CUP: 0, USD: 0 };
  for (const sale of state.sales) {
    if (sale.clientId === clientId && sale.status === "confirmada") {
      totals[sale.currency] += sale.balance;
    }
  }
  return { CUP: round2(totals.CUP), USD: round2(totals.USD) };
}

export function getSupplierBalance(state: AppState, supplierId: string): Record<Currency, number> {
  const totals: Record<Currency, number> = { CUP: 0, USD: 0 };
  for (const entry of state.entries) {
    if (entry.supplierId === supplierId && entry.status === "confirmada") {
      totals[entry.currency] += entry.balance;
    }
  }
  return { CUP: round2(totals.CUP), USD: round2(totals.USD) };
}

export function getOrderRemaining(order: Order, productId: string): number {
  const line = order.lines.find((item) => item.productId === productId);
  return line ? round6(line.quantity - line.deliveredQuantity) : 0;
}

/** Cantidad reservada por pedidos confirmados/parciales; no es una salida física. */
export function getReservedQuantity(state: AppState, productId: string): number {
  return round6(
    state.orders
      .filter((order) => order.status === "confirmado" || order.status === "parcial")
      .reduce((sum, order) => sum + getOrderRemaining(order, productId), 0),
  );
}

/** Existencia que puede comprometerse en nuevas ventas o confirmaciones. */
export function getAvailableStock(state: AppState, productId: string): number {
  const product = state.products.find((item) => item.id === productId);
  if (!product) return 0;
  return round6(product.stockPresentations - getReservedQuantity(state, productId));
}

export function registerSupplierAdvance(
  state: AppState,
  input: {
    supplierId: string;
    currency: Currency;
    amount: number;
    boxId: string;
    date: string;
    notes: string;
    createdBy: string;
  },
): AppState {
  const supplier = state.suppliers.find((item) => item.id === input.supplierId);
  if (!supplier) throw new Error("Selecciona un proveedor.");
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("El anticipo debe ser mayor que cero.");
  }
  requiredBox(state, input.boxId);
  const amount = round2(input.amount);
  ensureCashAvailable(state, input.boxId, input.currency, amount);
  const exchangeRate = rateFor(state, input.currency);
  const next = clone(state);
  const paymentId = makeId("pagsup");
  const payment: SupplierPayment = {
    id: paymentId,
    supplierId: supplier.id,
    date: input.date,
    currency: input.currency,
    amount,
    boxId: input.boxId,
    allocations: [],
    notes: input.notes.trim() || "Anticipo sin asignar a una entrega.",
    createdBy: input.createdBy || LOCAL_USER,
    createdAt: nowISO(),
  };
  next.supplierPayments.push(payment);
  next.cashMovements.push(
    newMovement({
      boxId: input.boxId,
      date: input.date,
      currency: input.currency,
      exchangeRate,
      type: "pago_proveedor",
      direction: "salida",
      amount: payment.amount,
      description: `Anticipo a ${supplier.name}`,
      originType: "proveedor",
      originId: paymentId,
      createdBy: input.createdBy || LOCAL_USER,
    }),
  );
  return next;
}

export function allocateSupplierAdvance(
  state: AppState,
  input: { paymentId: string; entryId: string; amount: number },
): AppState {
  const next = clone(state);
  const payment = next.supplierPayments.find((item) => item.id === input.paymentId);
  const entry = next.entries.find((item) => item.id === input.entryId);
  if (!payment || !entry || payment.supplierId !== entry.supplierId) {
    throw new Error("El anticipo y la entrada no pertenecen al mismo proveedor.");
  }
  if (payment.currency !== entry.currency) {
    throw new Error("El anticipo y la entrada deben usar la misma moneda.");
  }
  if (entry.status !== "confirmada") {
    throw new Error("Solo se puede asignar un anticipo a una entrada confirmada.");
  }
  const available = getUnallocatedSupplierAdvance(next, payment);
  const amount = round2(input.amount);
  if (amount <= 0 || amount > available || amount > entry.balance) {
    throw new Error("El importe supera el anticipo disponible o el saldo de la entrada.");
  }
  payment.allocations.push({ documentId: entry.id, amount });
  entry.paidAmount = round2(entry.paidAmount + amount);
  entry.balance = round2(entry.balance - amount);
  return next;
}

export function getUnallocatedSupplierAdvance(state: AppState, payment: SupplierPayment): number {
  const allocated = payment.allocations.reduce((sum, allocation) => {
    const entry = state.entries.find((item) => item.id === allocation.documentId);
    return entry?.status === "anulada" ? sum : sum + allocation.amount;
  }, 0);
  return round2(payment.amount - allocated);
}

export interface CashCloseSummary {
  boxId: string;
  date: string;
  currency: Currency;
  openingBalance: number;
  inflows: number;
  outflows: number;
  expectedClosing: number;
  physicalAmount: number | null;
  difference: number | null;
  movementCount: number;
}

/** Read-only daily reconciliation; it never posts an adjustment. */
export function getCashCloseSummary(
  state: AppState,
  boxId: string,
  date: string,
  currency: Currency,
): CashCloseSummary {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new Error("Indica una fecha válida para el cierre.");
  }
  if (!state.cashBoxes.some((box) => box.id === boxId)) {
    throw new Error("La caja seleccionada no existe.");
  }

  const movements = state.cashMovements.filter(
    (movement) =>
      movement.boxId === boxId &&
      movement.currency === currency &&
      !movement.reversedBy,
  );
  const before = movements.filter((movement) => movement.date.slice(0, 10) < date);
  const daily = movements.filter((movement) => movement.date.slice(0, 10) === date);
  const openingBalance = round2(
    before.reduce(
      (sum, movement) =>
        sum + (movement.direction === "entrada" ? movement.amount : -movement.amount),
      0,
    ),
  );
  const inflows = round2(
    daily
      .filter((movement) => movement.direction === "entrada")
      .reduce((sum, movement) => sum + movement.amount, 0),
  );
  const outflows = round2(
    daily
      .filter((movement) => movement.direction === "salida")
      .reduce((sum, movement) => sum + movement.amount, 0),
  );
  const expectedClosing = round2(openingBalance + inflows - outflows);
  const latestCount = state.cashCounts
    .filter(
      (count) =>
        count.boxId === boxId && count.currency === currency && count.date === date,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  return {
    boxId,
    date,
    currency,
    openingBalance,
    inflows,
    outflows,
    expectedClosing,
    physicalAmount: latestCount?.physicalAmount ?? null,
    difference: latestCount
      ? round2(latestCount.physicalAmount - expectedClosing)
      : null,
    movementCount: daily.length,
  };
}

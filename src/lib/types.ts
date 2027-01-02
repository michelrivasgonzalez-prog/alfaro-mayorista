export type Currency = "CUP" | "USD";
export type SaleType = "mayorista" | "detalle";
export type ClientType = "mayorista" | "minorista";
export type OrderStatus = "pendiente" | "confirmado" | "parcial" | "entregado" | "cancelado";

export interface Product {
  id: string;
  name: string;
  category: string;
  presentation: string;
  baseUnit: string;
  unitsPerPresentation: number;
  allowFraction: boolean;
  stockPresentations: number;
  averageCostCUP: number;
  priceWholesaleCUP: number;
  priceRetailCUP: number | null;
  supplierId: string | null;
  minStockPresentations: number;
  active: boolean;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  notes: string;
  createdAt: string;
}

export interface Client {
  id: string;
  name: string;
  type: ClientType;
  phone: string;
  notes: string;
  createdAt: string;
}

export interface EntryLine {
  productId: string;
  presentation: string;
  baseUnit: string;
  unitsPerPresentation: number;
  baseQuantity: number;
  quantity: number;
  unitCost: number;
  unitCostCUP: number;
  total: number;
}

export interface GoodsEntry {
  id: string;
  supplierId: string;
  date: string;
  reference?: string;
  currency: Currency;
  exchangeRate: number;
  lines: EntryLine[];
  total: number;
  paidAmount: number;
  balance: number;
  notes: string;
  status: "borrador" | "confirmada" | "anulada";
  createdBy: string;
  createdAt: string;
  confirmedAt?: string;
  annulledAt?: string;
  annulledBy?: string;
  annulmentReason?: string;
  annulledBalance?: number;
}

export interface SaleLine {
  productId: string;
  productName?: string;
  presentation: string;
  baseUnit: string;
  unitsPerPresentation: number;
  baseQuantity: number;
  quantity: number;
  unitPrice: number;
  unitCostCUP: number;
  total: number;
  costCUP: number;
}

export interface Sale {
  id: string;
  date: string;
  type: SaleType;
  clientId: string | null;
  clientName: string;
  currency: Currency;
  exchangeRate: number;
  lines: SaleLine[];
  subtotal: number;
  discount: number;
  total: number;
  totalCUP: number;
  costCUP: number;
  paidAmount: number;
  balance: number;
  orderId: string | null;
  status: "confirmada" | "anulada";
  createdBy: string;
  createdAt: string;
}

export interface OrderLine {
  productId: string;
  quantity: number;
  deliveredQuantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  date: string;
  clientId: string | null;
  clientName: string;
  saleType: SaleType;
  currency: Currency;
  exchangeRate: number;
  lines: OrderLine[];
  notes: string;
  status: OrderStatus;
  saleIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface CashBox {
  id: string;
  name: string;
  isDefault: boolean;
  active: boolean;
}

export type CashMovementType =
  | "apertura"
  | "venta"
  | "abono_cliente"
  | "pago_proveedor"
  | "gasto"
  | "retiro"
  | "ingreso"
  | "egreso"
  | "ajuste";

export interface CashMovement {
  id: string;
  boxId: string;
  date: string;
  currency: Currency;
  exchangeRate: number;
  type: CashMovementType;
  direction: "entrada" | "salida";
  amount: number;
  description: string;
  originType: "venta" | "entrada" | "cliente" | "proveedor" | "gasto" | "manual";
  originId: string | null;
  createdBy: string;
  createdAt: string;
  reversedBy: string | null;
}

export interface PaymentAllocation {
  documentId: string;
  amount: number;
}

export interface ClientPayment {
  id: string;
  clientId: string;
  date: string;
  currency: Currency;
  amount: number;
  boxId: string;
  allocations: PaymentAllocation[];
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface SupplierPayment {
  id: string;
  supplierId: string;
  date: string;
  currency: Currency;
  amount: number;
  boxId: string;
  allocations: PaymentAllocation[];
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  description: string;
  currency: Currency;
  exchangeRate: number;
  amount: number;
  amountCUP: number;
  boxId: string;
  createdBy: string;
  createdAt: string;
}

export interface CashCount {
  id: string;
  boxId: string;
  date: string;
  currency: Currency;
  expectedAmount: number;
  physicalAmount: number;
  difference: number;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface ExchangeRate {
  id: string;
  rate: number;
  date: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface AppState {
  version: 1;
  mode: "demo" | "real";
  settings: {
    businessName: string;
    allowNegativeStock: boolean;
  };
  products: Product[];
  suppliers: Supplier[];
  clients: Client[];
  entries: GoodsEntry[];
  sales: Sale[];
  orders: Order[];
  cashBoxes: CashBox[];
  cashMovements: CashMovement[];
  clientPayments: ClientPayment[];
  supplierPayments: SupplierPayment[];
  expenses: Expense[];
  cashCounts: CashCount[];
  exchangeRates: ExchangeRate[];
  currentRate: number;
}

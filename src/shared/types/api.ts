export type Role = "ADMIN" | "MANAGER" | "CASHIER" | "INVENTORY" | "AUDITOR";
export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  active?: boolean;
  passwordChangeRequired?: boolean;
}
export interface Settings {
  storeName: string;
  currency: string;
  timeZone: string;
  taxMode: string;
  costMethod: string;
  offlineSales: boolean;
  electronicPayments: string;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}
export interface Product {
  id: string;
  version: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  barcodes: string[];
  sellingPrice: number;
  taxRate: number;
  quantity: number;
  averageCost: number | null;
  inventoryValue: number | null;
  reorderLevel: number;
  active: boolean;
}
export interface ProductInput {
  sku: string;
  name: string;
  category: string;
  unit: string;
  barcodes: string[];
  sellingPrice: number;
  taxRate: number;
  reorderLevel: number;
  active: boolean;
  version: number | null;
}
export interface Supplier {
  id: string;
  name: string;
  contact: string;
}
export interface PurchaseLine {
  id: string;
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  received: number;
  unitCost: number;
}
export interface PurchaseOrder {
  id: string;
  reference: string;
  supplierId: string;
  supplier: string;
  expectedDate: string | null;
  status: "DRAFT" | "ORDERED" | "PARTIAL" | "RECEIVED" | "CANCELLED";
  notes: string;
  createdAt: string;
  lines: PurchaseLine[];
}
export interface StockMovement {
  id: string;
  productId: string;
  name: string;
  sku: string;
  type: string;
  reference: string;
  notes: string;
  actor: string;
  quantity: number;
  valueChange: number;
  lossValue: number;
  balanceAfter: number;
  createdAt: string;
}
export interface StockCount {
  id: string;
  reference: string;
  reason: string;
  countedBy: string;
  approvedBy: string | null;
  createdAt: string;
  approvedAt: string | null;
  lines: {
    productId: string;
    name: string;
    expected: number;
    counted: number;
  }[];
}
export interface Register {
  id: string;
  name: string;
}
export interface Till {
  id: string;
  registerId: string;
  register: string;
  cashier: string;
  openingCash: number;
  expectedCash: number;
  countedCash: number | null;
  variance: number | null;
  closeReason: string;
  openedAt: string;
  closedAt: string | null;
  closedBy: string | null;
}
export interface CashMovement {
  id: string;
  type: string;
  amount: number;
  reason: string;
  actor: string;
  createdAt: string;
}
export interface CartLine {
  productId: string;
  quantity: number;
  discount: number;
}
export interface QuoteLine extends CartLine {
  name: string;
  sku: string;
  unit: string;
  unitPrice: number;
  taxRate: number;
  net: number;
  tax: number;
  total: number;
}
export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  discount: number;
  net: number;
  tax: number;
  total: number;
}
export type Tender = "CASH" | "CARD" | "MOBILE_MONEY";
export interface TenderInput {
  method: Tender;
  amount: number;
  externalReference: string | null;
  confirmed: boolean;
}
export interface CheckoutInput {
  tillId: string;
  lines: CartLine[];
  payments: TenderInput[];
  expectedTotal: number;
  discountReason: string;
}
export interface Payment {
  id: string;
  method: Tender;
  amount: number;
  externalReference: string | null;
  status: string;
  refund: boolean;
  reference: string;
  createdAt: string;
  reconciledBy: string | null;
  reconciliationNote: string;
}
export interface SaleLine {
  id: string;
  productId: string;
  name: string;
  sku: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  net: number;
  tax: number;
  cost: number | null;
  returnedQuantity: number;
}
export interface Sale {
  id: string;
  reference: string;
  storeName: string;
  currency: string;
  cashier: string;
  register: string;
  createdAt: string;
  net: number;
  discount: number;
  tax: number;
  total: number;
  cost: number | null;
  changeAmount: number;
  lines: SaleLine[];
  payments: Payment[];
}
export interface ReturnReceipt {
  id: string;
  saleId: string;
  reference: string;
  reason: string;
  net: number;
  tax: number;
  total: number;
  createdAt: string;
}
export interface Summary {
  from: string;
  to: string;
  timeZone: string;
  currency: string;
  generatedAt: string;
  grossSales: number;
  discounts: number;
  returns: number;
  netSales: number;
  tax: number;
  cogs: number;
  grossProfit: number;
  margin: number | null;
  salesCount: number;
  returnsCount: number;
  inventoryValue: number;
  stockLosses: number;
  lowStockCount: number;
  unreconciledPayments: number;
}
export interface ProductProfit {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  netSales: number;
  cogs: number;
  grossProfit: number;
  margin: number | null;
}
export interface DailySales {
  date: string;
  netSales: number;
  cogs: number;
  grossProfit: number;
  tax: number;
}
export interface TrendBucket {
  from: string;
  to: string;
  netSales: number;
  cogs: number;
  grossProfit: number;
  tax: number;
}
export interface TenderTotal {
  method: string;
  sales: number;
  refunds: number;
  net: number;
}
export interface Valuation {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  value: number;
}
export interface AuditEvent {
  id: string;
  actor: string;
  action: string;
  reference: string;
  detail: string;
  createdAt: string;
}

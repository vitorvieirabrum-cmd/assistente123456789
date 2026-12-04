export type NavTab = 'overview' | 'inventory' | 'transactions' | 'balance';

export type TransactionType = 'sale' | 'purchase' | 'expense' | 'income' | 'adjustment';

export interface Product {
  id: string;
  name: string;
  category: string;
  stockQty: number;
  minStock: number;
  avgCost: number;
  salePrice: number;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  type: TransactionType;
  description: string;
  category: string;
  productId?: string;
  productName?: string;
  quantity?: number;
  unitPrice?: number;
  unitCost?: number;
  totalAmount: number;
  cogs?: number; // Custo das mercadorias vendidas apurado na venda
  paymentMethod?: string;
}

export interface LedgerState {
  products: Product[];
  transactions: Transaction[];
}

export interface ProductMetrics {
  product: Product;
  unitMargin: number;
  marginPct: number;
  markupPct: number;
  stockCostValue: number;
  stockRetailValue: number;
  stockPotentialProfit: number;
  soldQty: number;
  purchasedQty: number;
  realizedRevenue: number;
  realizedCogs: number;
  realizedProfit: number;
  stockStatus: 'ok' | 'low' | 'out';
}

export interface CategoryBreakdown {
  category: string;
  amount: number;
  pct: number;
}

export interface FinancialSummary {
  cashBalance: number;
  totalInflows: number;
  totalOutflows: number;
  salesRevenue: number;
  otherIncome: number;
  totalPurchases: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number;
  netProfit: number;
  netMarginPct: number;
  inventoryCostValue: number;
  inventoryRetailValue: number;
  inventoryPotentialProfit: number;
  totalUnitsInStock: number;
  totalSkus: number;
  lowStockCount: number;
  outOfStockCount: number;
  expensesByCategory: CategoryBreakdown[];
  salesCount: number;
  purchasesCount: number;
  expensesCount: number;
}

export interface StateResponse {
  state: LedgerState;
  summary: FinancialSummary;
  productMetrics: ProductMetrics[];
}

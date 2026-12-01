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
  cogs?: number; // Cost of goods sold recorded at time of sale
  paymentMethod?: string;
  batchId?: string;
}

export interface ExecutedOperationSummary {
  opType: 'PURCHASE_PRODUCT' | 'SELL_PRODUCT' | 'ADJUST_PRODUCT' | 'EXPENSE' | 'INCOME';
  label: string;
  detail: string;
  amount?: number;
  impactSign: 'positive' | 'negative' | 'neutral';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  imagePreview?: string;
  operations?: ExecutedOperationSummary[];
  batchId?: string;
  undone?: boolean;
}

export interface UndoProductDelta {
  productId: string;
  wasCreated: boolean;
  deltaQty: number;
  prevAvgCost: number;
  prevSalePrice: number;
  prevMinStock: number;
  prevCategory: string;
}

export interface UndoBatch {
  batchId: string;
  transactionIds: string[];
  productDeltas: UndoProductDelta[];
}

export interface LedgerState {
  products: Product[];
  transactions: Transaction[];
  messages: ChatMessage[];
  undoBatches: Record<string, UndoBatch>;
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

export interface ExecutiveAnalysis {
  headline: string;
  summary: string;
  highlights: string[];
  risks: string[];
  recommendations: string[];
  generatedAt: string;
}

export interface StateResponse {
  state: Omit<LedgerState, 'undoBatches'>;
  summary: FinancialSummary;
  productMetrics: ProductMetrics[];
}

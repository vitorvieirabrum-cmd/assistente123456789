import type {
  CategoryBreakdown,
  FinancialSummary,
  Product,
  ProductMetrics,
  Transaction,
} from '../types';

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatPct(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(1).replace('.', ',')}%`;
}

export function formatNumberBR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('pt-BR');
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function computeProductMetrics(
  products: Product[],
  transactions: Transaction[]
): ProductMetrics[] {
  return products.map((product) => {
    const prodTx = transactions.filter(
      (t) =>
        t.productId === product.id ||
        (!t.productId &&
          t.productName &&
          t.productName.trim().toLowerCase() === product.name.trim().toLowerCase())
    );

    let soldQty = 0;
    let purchasedQty = 0;
    let realizedRevenue = 0;
    let realizedCogs = 0;

    for (const tx of prodTx) {
      if (tx.type === 'sale') {
        const qty = tx.quantity ?? 0;
        soldQty += qty;
        realizedRevenue += tx.totalAmount;
        realizedCogs += tx.cogs ?? qty * product.avgCost;
      } else if (tx.type === 'purchase') {
        purchasedQty += tx.quantity ?? 0;
      }
    }

    const realizedProfit = realizedRevenue - realizedCogs;
    const unitMargin = product.salePrice > 0 ? product.salePrice - product.avgCost : 0;
    const marginPct =
      product.salePrice > 0 ? ((product.salePrice - product.avgCost) / product.salePrice) * 100 : 0;
    const markupPct =
      product.avgCost > 0 && product.salePrice > 0
        ? ((product.salePrice - product.avgCost) / product.avgCost) * 100
        : 0;

    const safeStock = Math.max(0, product.stockQty);
    const stockCostValue = safeStock * product.avgCost;
    const stockRetailValue = safeStock * product.salePrice;
    const stockPotentialProfit =
      product.salePrice > 0 ? stockRetailValue - stockCostValue : 0;

    let stockStatus: 'ok' | 'low' | 'out' = 'ok';
    if (safeStock <= 0) {
      stockStatus = 'out';
    } else if (safeStock <= product.minStock) {
      stockStatus = 'low';
    }

    return {
      product,
      unitMargin,
      marginPct,
      markupPct,
      stockCostValue,
      stockRetailValue,
      stockPotentialProfit,
      soldQty,
      purchasedQty,
      realizedRevenue,
      realizedCogs,
      realizedProfit,
      stockStatus,
    };
  });
}

export function computeFinancialSummary(
  products: Product[],
  transactions: Transaction[]
): FinancialSummary {
  const productMetrics = computeProductMetrics(products, transactions);

  let salesRevenue = 0;
  let otherIncome = 0;
  let totalPurchases = 0;
  let operatingExpenses = 0;
  let totalCogs = 0;
  let salesCount = 0;
  let purchasesCount = 0;
  let expensesCount = 0;

  const expenseMap = new Map<string, number>();

  for (const tx of transactions) {
    switch (tx.type) {
      case 'sale':
        salesRevenue += tx.totalAmount;
        totalCogs += tx.cogs ?? 0;
        salesCount += 1;
        break;
      case 'income':
        otherIncome += tx.totalAmount;
        break;
      case 'purchase':
        totalPurchases += tx.totalAmount;
        purchasesCount += 1;
        break;
      case 'expense': {
        operatingExpenses += tx.totalAmount;
        expensesCount += 1;
        const cat = tx.category?.trim() || 'Despesas Gerais';
        expenseMap.set(cat, (expenseMap.get(cat) ?? 0) + tx.totalAmount);
        break;
      }
      case 'adjustment':
      default:
        break;
    }
  }

  const totalInflows = salesRevenue + otherIncome;
  const totalOutflows = totalPurchases + operatingExpenses;
  const cashBalance = totalInflows - totalOutflows;

  const grossProfit = salesRevenue - totalCogs;
  const grossMarginPct = salesRevenue > 0 ? (grossProfit / salesRevenue) * 100 : 0;

  const netProfit = grossProfit + otherIncome - operatingExpenses;
  const netMarginPct = totalInflows > 0 ? (netProfit / totalInflows) * 100 : 0;

  let inventoryCostValue = 0;
  let inventoryRetailValue = 0;
  let inventoryPotentialProfit = 0;
  let totalUnitsInStock = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const pm of productMetrics) {
    inventoryCostValue += pm.stockCostValue;
    inventoryRetailValue += pm.stockRetailValue;
    inventoryPotentialProfit += pm.stockPotentialProfit;
    totalUnitsInStock += Math.max(0, pm.product.stockQty);
    if (pm.stockStatus === 'low') lowStockCount += 1;
    if (pm.stockStatus === 'out') outOfStockCount += 1;
  }

  const expensesByCategory: CategoryBreakdown[] = Array.from(expenseMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      pct: operatingExpenses > 0 ? (amount / operatingExpenses) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    cashBalance,
    totalInflows,
    totalOutflows,
    salesRevenue,
    otherIncome,
    totalPurchases,
    totalCogs,
    grossProfit,
    grossMarginPct,
    operatingExpenses,
    netProfit,
    netMarginPct,
    inventoryCostValue,
    inventoryRetailValue,
    inventoryPotentialProfit,
    totalUnitsInStock,
    totalSkus: products.length,
    lowStockCount,
    outOfStockCount,
    expensesByCategory,
    salesCount,
    purchasesCount,
    expensesCount,
  };
}

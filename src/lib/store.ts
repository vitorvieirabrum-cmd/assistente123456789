import {
  computeFinancialSummary,
  computeProductMetrics,
  todayISO,
} from './accounting';
import type {
  LedgerState,
  Product,
  StateResponse,
  Transaction,
} from '../types';

const STORAGE_KEY = 'contaclara_ledger_v1';

export function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function emptyState(): LedgerState {
  return {
    products: [],
    transactions: [],
  };
}

export function loadState(): LedgerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<LedgerState>;
    return {
      products: Array.isArray(parsed.products) ? parsed.products : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    return emptyState();
  }
}

export function saveState(state: LedgerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Erro ao salvar estado no localStorage:', err);
  }
}

export function buildStateResponse(state: LedgerState): StateResponse {
  const summary = computeFinancialSummary(state.products, state.transactions);
  const productMetrics = computeProductMetrics(state.products, state.transactions);
  return {
    state,
    summary,
    productMetrics,
  };
}

export function addManualProduct(
  state: LedgerState,
  payload: {
    name: string;
    category: string;
    stockQty: number;
    minStock: number;
    avgCost: number;
    salePrice: number;
  }
): LedgerState {
  const newProduct: Product = {
    id: createId('prod'),
    name: payload.name.trim(),
    category: payload.category.trim() || 'Geral',
    stockQty: Math.max(0, Number(payload.stockQty ?? 0)),
    minStock: Math.max(0, Number(payload.minStock ?? 5)),
    avgCost: Math.max(0, Number(payload.avgCost ?? 0)),
    salePrice: Math.max(0, Number(payload.salePrice ?? 0)),
    updatedAt: new Date().toISOString(),
  };
  state.products.push(newProduct);
  saveState(state);
  return state;
}

export function updateManualProduct(
  state: LedgerState,
  id: string,
  payload: Partial<Product>
): LedgerState {
  const prod = state.products.find((p) => p.id === id);
  if (!prod) {
    throw new Error('Produto não encontrado.');
  }
  if (payload.name?.trim()) prod.name = payload.name.trim();
  if (payload.category?.trim()) prod.category = payload.category.trim();
  if (payload.stockQty !== undefined) prod.stockQty = Math.max(0, Number(payload.stockQty));
  if (payload.minStock !== undefined) prod.minStock = Math.max(0, Number(payload.minStock));
  if (payload.avgCost !== undefined) prod.avgCost = Math.max(0, Number(payload.avgCost));
  if (payload.salePrice !== undefined) prod.salePrice = Math.max(0, Number(payload.salePrice));
  prod.updatedAt = new Date().toISOString();
  saveState(state);
  return state;
}

export function deleteManualProduct(state: LedgerState, id: string): LedgerState {
  state.products = state.products.filter((p) => p.id !== id);
  saveState(state);
  return state;
}

export function addManualTransaction(
  state: LedgerState,
  body: {
    type: Transaction['type'];
    description: string;
    category?: string;
    productId?: string;
    productName?: string;
    quantity?: number;
    unitPrice?: number;
    unitCost?: number;
    totalAmount?: number;
    paymentMethod?: string;
    date?: string;
  }
): LedgerState {
  const now = new Date().toISOString();
  const txDate = body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : todayISO();
  const qty = Math.max(0, Number(body.quantity ?? 0));

  let product = body.productId
    ? state.products.find((p) => p.id === body.productId)
    : body.productName
    ? state.products.find(
        (p) => p.name.trim().toLowerCase() === body.productName!.trim().toLowerCase()
      )
    : undefined;

  let totalAmount = Math.max(0, Number(body.totalAmount ?? 0));
  let cogs: number | undefined;
  let unitCost = body.unitCost !== undefined ? Math.max(0, Number(body.unitCost)) : undefined;
  let unitPrice = body.unitPrice !== undefined ? Math.max(0, Number(body.unitPrice)) : undefined;

  if (body.type === 'purchase' && (product || body.productName?.trim())) {
    const effectiveQty = qty > 0 ? qty : 1;
    const effectiveUnitCost =
      unitCost !== undefined && unitCost > 0
        ? unitCost
        : totalAmount > 0
        ? totalAmount / effectiveQty
        : 0;
    totalAmount = totalAmount > 0 ? totalAmount : effectiveQty * effectiveUnitCost;
    unitCost = effectiveUnitCost;

    if (!product) {
      product = {
        id: createId('prod'),
        name: body.productName!.trim(),
        category: body.category?.trim() || 'Geral',
        stockQty: effectiveQty,
        minStock: 5,
        avgCost: effectiveUnitCost,
        salePrice: unitPrice ?? 0,
        updatedAt: now,
      };
      state.products.push(product);
    } else {
      const oldStock = Math.max(0, product.stockQty);
      if (effectiveUnitCost > 0) {
        product.avgCost =
          (oldStock * product.avgCost + effectiveQty * effectiveUnitCost) /
          (oldStock + effectiveQty);
      }
      product.stockQty += effectiveQty;
      if (unitPrice && unitPrice > 0) product.salePrice = unitPrice;
      product.updatedAt = now;
    }
  } else if (body.type === 'sale' && product) {
    const effectiveQty = qty > 0 ? qty : 1;
    const effectiveUnitPrice =
      unitPrice !== undefined && unitPrice > 0
        ? unitPrice
        : totalAmount > 0
        ? totalAmount / effectiveQty
        : product.salePrice;
    totalAmount = totalAmount > 0 ? totalAmount : effectiveQty * effectiveUnitPrice;
    unitPrice = effectiveUnitPrice;
    unitCost = product.avgCost;
    cogs = effectiveQty * product.avgCost;
    product.stockQty = Math.max(0, product.stockQty - effectiveQty);
    product.updatedAt = now;
  }

  const tx: Transaction = {
    id: createId('tx'),
    date: txDate,
    createdAt: now,
    type: body.type,
    description: body.description.trim(),
    category: body.category?.trim() || product?.category || 'Geral',
    productId: product?.id,
    productName: product?.name || body.productName,
    quantity: qty > 0 ? qty : undefined,
    unitPrice,
    unitCost,
    totalAmount,
    cogs,
    paymentMethod: body.paymentMethod,
  };

  state.transactions.unshift(tx);
  saveState(state);
  return state;
}

export function deleteManualTransaction(state: LedgerState, id: string): LedgerState {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return state;

  if (tx.productId && tx.quantity) {
    const prod = state.products.find((p) => p.id === tx.productId);
    if (prod) {
      if (tx.type === 'sale') {
        prod.stockQty += tx.quantity;
      } else if (tx.type === 'purchase') {
        prod.stockQty = Math.max(0, prod.stockQty - tx.quantity);
      }
      prod.updatedAt = new Date().toISOString();
    }
  }
  state.transactions = state.transactions.filter((t) => t.id !== id);
  saveState(state);
  return state;
}

export function seedExampleStore(): LedgerState {
  const today = todayISO();
  const d1 = new Date(Date.now() - 86400000 * 4).toISOString().slice(0, 10);
  const d2 = new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 10);
  const d3 = new Date(Date.now() - 86400000 * 1).toISOString().slice(0, 10);
  const now = new Date().toISOString();

  const products: Product[] = [
    {
      id: 'prod_camiseta',
      name: 'Camiseta Algodão Pima',
      category: 'Vestuário',
      stockQty: 22,
      minStock: 10,
      avgCost: 34.5,
      salePrice: 89.9,
      updatedAt: now,
    },
    {
      id: 'prod_tenis',
      name: 'Tênis Urbano Canvas',
      category: 'Calçados',
      stockQty: 4,
      minStock: 6,
      avgCost: 112.0,
      salePrice: 249.0,
      updatedAt: now,
    },
    {
      id: 'prod_mochila',
      name: 'Mochila Impermeável 20L',
      category: 'Acessórios',
      stockQty: 11,
      minStock: 5,
      avgCost: 68.0,
      salePrice: 159.0,
      updatedAt: now,
    },
    {
      id: 'prod_garrafa',
      name: 'Garrafa Térmica Inox 750ml',
      category: 'Acessórios',
      stockQty: 0,
      minStock: 8,
      avgCost: 29.0,
      salePrice: 74.9,
      updatedAt: now,
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx_1',
      date: today,
      createdAt: now,
      type: 'sale',
      description: 'Venda de 6x Camiseta Algodão Pima',
      category: 'Vestuário',
      productId: 'prod_camiseta',
      productName: 'Camiseta Algodão Pima',
      quantity: 6,
      unitPrice: 89.9,
      unitCost: 34.5,
      totalAmount: 539.4,
      cogs: 207.0,
      paymentMethod: 'Pix',
    },
    {
      id: 'tx_2',
      date: today,
      createdAt: now,
      type: 'expense',
      description: 'Anúncios patrocinados da semana',
      category: 'Marketing',
      totalAmount: 240.0,
      paymentMethod: 'Cartão',
    },
    {
      id: 'tx_3',
      date: d3,
      createdAt: now,
      type: 'sale',
      description: 'Venda de 5x Tênis Urbano Canvas',
      category: 'Calçados',
      productId: 'prod_tenis',
      productName: 'Tênis Urbano Canvas',
      quantity: 5,
      unitPrice: 249.0,
      unitCost: 112.0,
      totalAmount: 1245.0,
      cogs: 560.0,
      paymentMethod: 'Cartão de Crédito',
    },
    {
      id: 'tx_4',
      date: d3,
      createdAt: now,
      type: 'sale',
      description: 'Venda de 8x Garrafa Térmica Inox 750ml',
      category: 'Acessórios',
      productId: 'prod_garrafa',
      productName: 'Garrafa Térmica Inox 750ml',
      quantity: 8,
      unitPrice: 74.9,
      unitCost: 29.0,
      totalAmount: 599.2,
      cogs: 232.0,
      paymentMethod: 'Pix',
    },
    {
      id: 'tx_5',
      date: d2,
      createdAt: now,
      type: 'sale',
      description: 'Venda de 4x Mochila Impermeável 20L',
      category: 'Acessórios',
      productId: 'prod_mochila',
      productName: 'Mochila Impermeável 20L',
      quantity: 4,
      unitPrice: 159.0,
      unitCost: 68.0,
      totalAmount: 636.0,
      cogs: 272.0,
      paymentMethod: 'Pix',
    },
    {
      id: 'tx_6',
      date: d2,
      createdAt: now,
      type: 'expense',
      description: 'Aluguel e condomínio da loja',
      category: 'Aluguel e Infra',
      totalAmount: 850.0,
      paymentMethod: 'Boleto',
    },
    {
      id: 'tx_7',
      date: d1,
      createdAt: now,
      type: 'income',
      description: 'Capital de giro inicial e ajuste de caixa',
      category: 'Aporte / Caixa',
      totalAmount: 3500.0,
      paymentMethod: 'Transferência',
    },
    {
      id: 'tx_8',
      date: d1,
      createdAt: now,
      type: 'purchase',
      description: 'Compra de 28x Camiseta Algodão Pima',
      category: 'Vestuário',
      productId: 'prod_camiseta',
      productName: 'Camiseta Algodão Pima',
      quantity: 28,
      unitCost: 34.5,
      totalAmount: 966.0,
    },
    {
      id: 'tx_9',
      date: d1,
      createdAt: now,
      type: 'purchase',
      description: 'Compra de 9x Tênis Urbano Canvas',
      category: 'Calçados',
      productId: 'prod_tenis',
      productName: 'Tênis Urbano Canvas',
      quantity: 9,
      unitCost: 112.0,
      totalAmount: 1008.0,
    },
    {
      id: 'tx_10',
      date: d1,
      createdAt: now,
      type: 'purchase',
      description: 'Compra de 15x Mochila Impermeável 20L',
      category: 'Acessórios',
      productId: 'prod_mochila',
      productName: 'Mochila Impermeável 20L',
      quantity: 15,
      unitCost: 68.0,
      totalAmount: 1020.0,
    },
    {
      id: 'tx_11',
      date: d1,
      createdAt: now,
      type: 'purchase',
      description: 'Compra de 8x Garrafa Térmica Inox 750ml',
      category: 'Acessórios',
      productId: 'prod_garrafa',
      productName: 'Garrafa Térmica Inox 750ml',
      quantity: 8,
      unitCost: 29.0,
      totalAmount: 232.0,
    },
  ];

  const state: LedgerState = {
    products,
    transactions,
  };

  saveState(state);
  return state;
}

export function resetStore(): LedgerState {
  const fresh = emptyState();
  saveState(fresh);
  return fresh;
}

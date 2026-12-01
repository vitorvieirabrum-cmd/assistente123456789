import {
  computeFinancialSummary,
  computeProductMetrics,
  formatBRL,
  todayISO,
} from './accounting';
import type {
  ChatMessage,
  ExecutedOperationSummary,
  LedgerState,
  Product,
  StateResponse,
  Transaction,
  UndoProductDelta,
} from '../types';

export interface AiParsedOperation {
  opType: 'PURCHASE_PRODUCT' | 'SELL_PRODUCT' | 'ADJUST_PRODUCT' | 'EXPENSE' | 'INCOME';
  productName?: string;
  category?: string;
  quantity?: number;
  unitCost?: number;
  unitPrice?: number;
  minStock?: number;
  totalAmount?: number;
  description: string;
  paymentMethod?: string;
  date?: string;
}

const STORAGE_KEY = 'contaclara_ledger_v1';

export function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function emptyState(): LedgerState {
  return {
    products: [],
    transactions: [],
    messages: [],
    undoBatches: {},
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
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      undoBatches:
        parsed.undoBatches && typeof parsed.undoBatches === 'object'
          ? parsed.undoBatches
          : {},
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
  const { undoBatches: _omit, ...publicState } = state;
  const summary = computeFinancialSummary(state.products, state.transactions);
  const productMetrics = computeProductMetrics(state.products, state.transactions);
  return {
    state: publicState,
    summary,
    productMetrics,
  };
}

function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function findProductByName(products: Product[], name?: string): Product | undefined {
  if (!name) return undefined;
  const target = normalizeName(name);
  if (!target) return undefined;

  const exact = products.find((p) => normalizeName(p.name) === target);
  if (exact) return exact;

  return products.find((p) => {
    const cand = normalizeName(p.name);
    return cand.includes(target) || target.includes(cand);
  });
}

export function applyAiOperations(
  state: LedgerState,
  operations: AiParsedOperation[],
  batchId: string
): ExecutedOperationSummary[] {
  const summaries: ExecutedOperationSummary[] = [];
  const transactionIds: string[] = [];
  const productDeltas: UndoProductDelta[] = [];
  const now = new Date().toISOString();

  for (const op of operations) {
    const txDate = op.date && /^\d{4}-\d{2}-\d{2}$/.test(op.date) ? op.date : todayISO();

    if (op.opType === 'PURCHASE_PRODUCT') {
      const name = op.productName?.trim() || op.description || 'Mercadoria';
      const qty = Math.max(0, Number(op.quantity ?? 1));
      let unitCost = Number(op.unitCost ?? 0);
      const totalAmount =
        op.totalAmount !== undefined && op.totalAmount > 0
          ? Number(op.totalAmount)
          : qty * unitCost;
      if (unitCost <= 0 && qty > 0 && totalAmount > 0) {
        unitCost = totalAmount / qty;
      }

      let product = findProductByName(state.products, name);
      const wasCreated = !product;
      const prevAvgCost = product ? product.avgCost : 0;
      const prevSalePrice = product ? product.salePrice : 0;
      const prevMinStock = product ? product.minStock : 5;
      const prevCategory = product ? product.category : op.category?.trim() || 'Geral';

      if (!product) {
        product = {
          id: createId('prod'),
          name,
          category: op.category?.trim() || 'Geral',
          stockQty: 0,
          minStock: op.minStock !== undefined && op.minStock >= 0 ? Number(op.minStock) : 5,
          avgCost: unitCost,
          salePrice: op.unitPrice !== undefined && op.unitPrice > 0 ? Number(op.unitPrice) : 0,
          updatedAt: now,
        };
        state.products.push(product);
      } else {
        const oldStock = Math.max(0, product.stockQty);
        if (qty > 0 && unitCost > 0) {
          const totalCostPool = oldStock * product.avgCost + qty * unitCost;
          product.avgCost = totalCostPool / (oldStock + qty);
        }
        if (op.unitPrice !== undefined && op.unitPrice > 0) {
          product.salePrice = Number(op.unitPrice);
        }
        if (op.category?.trim()) {
          product.category = op.category.trim();
        }
        if (op.minStock !== undefined && op.minStock >= 0) {
          product.minStock = Number(op.minStock);
        }
        product.updatedAt = now;
      }

      product.stockQty += qty;

      productDeltas.push({
        productId: product.id,
        wasCreated,
        deltaQty: qty,
        prevAvgCost,
        prevSalePrice,
        prevMinStock,
        prevCategory,
      });

      const tx: Transaction = {
        id: createId('tx'),
        date: txDate,
        createdAt: now,
        type: 'purchase',
        description: op.description || `Compra de ${qty}x ${product.name}`,
        category: product.category,
        productId: product.id,
        productName: product.name,
        quantity: qty,
        unitCost,
        totalAmount,
        paymentMethod: op.paymentMethod,
        batchId,
      };
      state.transactions.unshift(tx);
      transactionIds.push(tx.id);

      summaries.push({
        opType: 'PURCHASE_PRODUCT',
        label: `Entrada de estoque · ${product.name}`,
        detail: `+${qty} un. (custo ${formatBRL(unitCost)}/un.)`,
        amount: totalAmount,
        impactSign: 'negative',
      });
    } else if (op.opType === 'SELL_PRODUCT') {
      const name = op.productName?.trim() || op.description || 'Mercadoria';
      const qty = Math.max(0, Number(op.quantity ?? 1));
      let product = findProductByName(state.products, name);
      const wasCreated = !product;
      const prevAvgCost = product ? product.avgCost : 0;
      const prevSalePrice = product ? product.salePrice : 0;
      const prevMinStock = product ? product.minStock : 5;
      const prevCategory = product ? product.category : op.category?.trim() || 'Geral';

      let unitPrice = Number(op.unitPrice ?? 0);
      if (unitPrice <= 0 && op.totalAmount && qty > 0) {
        unitPrice = Number(op.totalAmount) / qty;
      }
      if (unitPrice <= 0 && product && product.salePrice > 0) {
        unitPrice = product.salePrice;
      }

      const totalAmount =
        op.totalAmount !== undefined && op.totalAmount > 0
          ? Number(op.totalAmount)
          : qty * unitPrice;

      if (!product) {
        product = {
          id: createId('prod'),
          name,
          category: op.category?.trim() || 'Geral',
          stockQty: 0,
          minStock: 5,
          avgCost: Number(op.unitCost ?? 0),
          salePrice: unitPrice,
          updatedAt: now,
        };
        state.products.push(product);
      } else {
        if (unitPrice > 0 && product.salePrice <= 0) {
          product.salePrice = unitPrice;
        }
        product.updatedAt = now;
      }

      const previousStock = product.stockQty;
      product.stockQty = Math.max(0, product.stockQty - qty);
      const actualDelta = product.stockQty - previousStock;

      productDeltas.push({
        productId: product.id,
        wasCreated,
        deltaQty: actualDelta,
        prevAvgCost,
        prevSalePrice,
        prevMinStock,
        prevCategory,
      });

      const cogs = qty * product.avgCost;
      const tx: Transaction = {
        id: createId('tx'),
        date: txDate,
        createdAt: now,
        type: 'sale',
        description: op.description || `Venda de ${qty}x ${product.name}`,
        category: product.category,
        productId: product.id,
        productName: product.name,
        quantity: qty,
        unitPrice,
        unitCost: product.avgCost,
        totalAmount,
        cogs,
        paymentMethod: op.paymentMethod,
        batchId,
      };
      state.transactions.unshift(tx);
      transactionIds.push(tx.id);

      summaries.push({
        opType: 'SELL_PRODUCT',
        label: `Venda · ${product.name}`,
        detail: `-${qty} un. a ${formatBRL(unitPrice)}/un. (lucro ${formatBRL(totalAmount - cogs)})`,
        amount: totalAmount,
        impactSign: 'positive',
      });
    } else if (op.opType === 'ADJUST_PRODUCT') {
      const name = op.productName?.trim() || op.description || 'Mercadoria';
      let product = findProductByName(state.products, name);
      const prevAvgCost = product ? product.avgCost : 0;
      const prevSalePrice = product ? product.salePrice : 0;
      const prevMinStock = product ? product.minStock : 5;
      const prevCategory = product ? product.category : op.category?.trim() || 'Geral';

      if (!product) {
        product = {
          id: createId('prod'),
          name,
          category: op.category?.trim() || 'Geral',
          stockQty: Math.max(0, Number(op.quantity ?? 0)),
          minStock: op.minStock !== undefined ? Number(op.minStock) : 5,
          avgCost: Number(op.unitCost ?? 0),
          salePrice: Number(op.unitPrice ?? 0),
          updatedAt: now,
        };
        state.products.push(product);
        productDeltas.push({
          productId: product.id,
          wasCreated: true,
          deltaQty: product.stockQty,
          prevAvgCost,
          prevSalePrice,
          prevMinStock,
          prevCategory,
        });
      } else {
        const oldQty = product.stockQty;
        if (op.quantity !== undefined && op.quantity !== null) {
          product.stockQty = Math.max(0, Number(op.quantity));
        }
        if (op.unitCost !== undefined && op.unitCost > 0) {
          product.avgCost = Number(op.unitCost);
        }
        if (op.unitPrice !== undefined && op.unitPrice > 0) {
          product.salePrice = Number(op.unitPrice);
        }
        if (op.minStock !== undefined && op.minStock >= 0) {
          product.minStock = Number(op.minStock);
        }
        if (op.category?.trim()) {
          product.category = op.category.trim();
        }
        product.updatedAt = now;
        productDeltas.push({
          productId: product.id,
          wasCreated: false,
          deltaQty: product.stockQty - oldQty,
          prevAvgCost,
          prevSalePrice,
          prevMinStock,
          prevCategory,
        });
      }

      const tx: Transaction = {
        id: createId('tx'),
        date: txDate,
        createdAt: now,
        type: 'adjustment',
        description: op.description || `Ajuste de cadastro/estoque · ${product.name}`,
        category: product.category,
        productId: product.id,
        productName: product.name,
        quantity: product.stockQty,
        totalAmount: 0,
        batchId,
      };
      state.transactions.unshift(tx);
      transactionIds.push(tx.id);

      summaries.push({
        opType: 'ADJUST_PRODUCT',
        label: `Cadastro atualizado · ${product.name}`,
        detail: `Estoque: ${product.stockQty} un. · Venda: ${formatBRL(product.salePrice)}`,
        impactSign: 'neutral',
      });
    } else if (op.opType === 'EXPENSE') {
      const amount = Math.max(0, Number(op.totalAmount ?? 0));
      const tx: Transaction = {
        id: createId('tx'),
        date: txDate,
        createdAt: now,
        type: 'expense',
        description: op.description || 'Despesa operacional',
        category: op.category?.trim() || 'Despesas Gerais',
        totalAmount: amount,
        paymentMethod: op.paymentMethod,
        batchId,
      };
      state.transactions.unshift(tx);
      transactionIds.push(tx.id);

      summaries.push({
        opType: 'EXPENSE',
        label: `Despesa · ${tx.category}`,
        detail: tx.description,
        amount,
        impactSign: 'negative',
      });
    } else if (op.opType === 'INCOME') {
      const amount = Math.max(0, Number(op.totalAmount ?? 0));
      const tx: Transaction = {
        id: createId('tx'),
        date: txDate,
        createdAt: now,
        type: 'income',
        description: op.description || 'Entrada financeira',
        category: op.category?.trim() || 'Outras Receitas',
        totalAmount: amount,
        paymentMethod: op.paymentMethod,
        batchId,
      };
      state.transactions.unshift(tx);
      transactionIds.push(tx.id);

      summaries.push({
        opType: 'INCOME',
        label: `Entrada · ${tx.category}`,
        detail: tx.description,
        amount,
        impactSign: 'positive',
      });
    }
  }

  if (transactionIds.length > 0 || productDeltas.length > 0) {
    state.undoBatches[batchId] = {
      batchId,
      transactionIds,
      productDeltas,
    };
  }

  return summaries;
}

export function undoOperationBatch(state: LedgerState, batchId: string): boolean {
  const batch = state.undoBatches[batchId];
  if (!batch) return false;

  const txIdSet = new Set(batch.transactionIds);
  state.transactions = state.transactions.filter((tx) => !txIdSet.has(tx.id));

  for (let i = batch.productDeltas.length - 1; i >= 0; i -= 1) {
    const delta = batch.productDeltas[i];
    const idx = state.products.findIndex((p) => p.id === delta.productId);
    if (idx === -1) continue;

    const hasOtherTx = state.transactions.some((tx) => tx.productId === delta.productId);
    if (delta.wasCreated && !hasOtherTx) {
      state.products.splice(idx, 1);
    } else {
      const prod = state.products[idx];
      prod.stockQty = Math.max(0, prod.stockQty - delta.deltaQty);
      prod.avgCost = delta.prevAvgCost;
      prod.salePrice = delta.prevSalePrice;
      prod.minStock = delta.prevMinStock;
      prod.category = delta.prevCategory;
      prod.updatedAt = new Date().toISOString();
    }
  }

  const msg = state.messages.find((m) => m.batchId === batchId);
  if (msg) {
    msg.undone = true;
  }

  delete state.undoBatches[batchId];
  return true;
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

  const messages: ChatMessage[] = [
    {
      id: createId('msg'),
      role: 'assistant',
      content:
        'Carreguei uma loja de exemplo com 4 mercadorias, compras de reposição, vendas e despesas operacionais. Você já pode conversar comigo para registrar novas vendas, compras, gastos ou perguntar sobre suas margens e estoque.',
      createdAt: now,
    },
  ];

  const state: LedgerState = {
    products,
    transactions,
    messages,
    undoBatches: {},
  };

  saveState(state);
  return state;
}

export function resetStore(): LedgerState {
  const fresh = emptyState();
  saveState(fresh);
  return fresh;
}

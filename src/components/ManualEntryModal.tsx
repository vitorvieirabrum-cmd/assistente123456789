import { X } from 'lucide-react';
import { useState } from 'react';
import { todayISO } from '../lib/accounting';
import type { Product, TransactionType } from '../types';

interface ManualEntryModalProps {
  isOpen: boolean;
  initialMode: 'transaction' | 'product';
  initialTxType?: TransactionType;
  initialProduct?: Product | null;
  products: Product[];
  editingProduct?: Product | null;
  onClose: () => void;
  onSaveTransaction: (payload: {
    type: TransactionType;
    description: string;
    category: string;
    productId?: string;
    productName?: string;
    quantity?: number;
    unitPrice?: number;
    unitCost?: number;
    totalAmount: number;
    paymentMethod?: string;
    date: string;
  }) => void;
  onSaveProduct: (
    payload: {
      name: string;
      category: string;
      stockQty: number;
      minStock: number;
      avgCost: number;
      salePrice: number;
    },
    editingId?: string
  ) => void;
}

export function ManualEntryModal({
  isOpen,
  initialMode,
  initialTxType = 'sale',
  initialProduct = null,
  products,
  editingProduct,
  onClose,
  onSaveTransaction,
  onSaveProduct,
}: ManualEntryModalProps) {
  const [mode, setMode] = useState<'transaction' | 'product'>(
    editingProduct ? 'product' : initialMode
  );

  // Transaction form state
  const [txType, setTxType] = useState<TransactionType>(initialTxType);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(initialProduct?.category ?? '');
  const [selectedProductId, setSelectedProductId] = useState(initialProduct?.id ?? '');
  const [newProductName, setNewProductName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitValue, setUnitValue] = useState(() => {
    if (!initialProduct) return '';
    if (initialTxType === 'sale' && initialProduct.salePrice > 0) {
      return String(initialProduct.salePrice);
    }
    if (initialTxType === 'purchase' && initialProduct.avgCost > 0) {
      return String(initialProduct.avgCost);
    }
    return '';
  });
  const [totalAmount, setTotalAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Pix');
  const [date, setDate] = useState(todayISO());

  // Product form state
  const [prodName, setProdName] = useState(editingProduct?.name ?? '');
  const [prodCategory, setProdCategory] = useState(editingProduct?.category ?? 'Geral');
  const [prodStock, setProdStock] = useState(
    editingProduct ? String(editingProduct.stockQty) : '0'
  );
  const [prodMinStock, setProdMinStock] = useState(
    editingProduct ? String(editingProduct.minStock) : '5'
  );
  const [prodAvgCost, setProdAvgCost] = useState(
    editingProduct ? String(editingProduct.avgCost) : '0'
  );
  const [prodSalePrice, setProdSalePrice] = useState(
    editingProduct ? String(editingProduct.salePrice) : '0'
  );

  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isProductFlow = txType === 'sale' || txType === 'purchase';

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'product') {
      if (!prodName.trim()) {
        setError('Informe o nome do produto.');
        return;
      }
      onSaveProduct(
        {
          name: prodName.trim(),
          category: prodCategory.trim() || 'Geral',
          stockQty: Math.max(0, Number(prodStock) || 0),
          minStock: Math.max(0, Number(prodMinStock) || 0),
          avgCost: Math.max(0, Number(prodAvgCost) || 0),
          salePrice: Math.max(0, Number(prodSalePrice) || 0),
        },
        editingProduct?.id
      );
      onClose();
      return;
    }

    const qty = Math.max(0, Number(quantity) || 0);
    const unit = Math.max(0, Number(unitValue) || 0);
    const computedTotal = Number(totalAmount) > 0 ? Number(totalAmount) : qty * unit;

    if (computedTotal <= 0) {
      setError('Informe um valor total maior que zero.');
      return;
    }

    const matchedProd = products.find((p) => p.id === selectedProductId);
    const desc =
      description.trim() ||
      (txType === 'sale'
        ? `Venda de ${qty}x ${matchedProd?.name || newProductName || 'Mercadoria'}`
        : txType === 'purchase'
        ? `Compra de ${qty}x ${matchedProd?.name || newProductName || 'Mercadoria'}`
        : txType === 'expense'
        ? 'Despesa operacional'
        : 'Entrada financeira');

    onSaveTransaction({
      type: txType,
      description: desc,
      category:
        category.trim() ||
        matchedProd?.category ||
        (txType === 'expense' ? 'Despesas Gerais' : 'Geral'),
      productId: matchedProd?.id,
      productName: matchedProd?.name || newProductName.trim() || undefined,
      quantity: isProductFlow ? qty : undefined,
      unitPrice: txType === 'sale' && unit > 0 ? unit : undefined,
      unitCost: txType === 'purchase' && unit > 0 ? unit : undefined,
      totalAmount: computedTotal,
      paymentMethod: paymentMethod.trim() || undefined,
      date,
    });
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 sm:p-4"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-lg w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-lg">
        <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5" />
        <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="modal-title" className="font-display text-base font-semibold text-slate-900">
            {editingProduct ? 'Editar Mercadoria' : 'Novo Lançamento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!editingProduct && (
          <div className="px-5 sm:px-6 pt-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('transaction')}
                className={`min-h-[40px] sm:min-h-0 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'transaction'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Movimentação
              </button>
              <button
                type="button"
                onClick={() => setMode('product')}
                className={`min-h-[40px] sm:min-h-0 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'product'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cadastrar Produto
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {mode === 'transaction' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tipo de movimentação
                </label>
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                  {[
                    { id: 'sale', label: 'Venda' },
                    { id: 'purchase', label: 'Compra' },
                    { id: 'expense', label: 'Despesa' },
                    { id: 'income', label: 'Entrada' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTxType(item.id as TransactionType)}
                      className={`min-h-[40px] sm:min-h-0 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        txType === item.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {isProductFlow && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Produto existente
                    </label>
                    <select
                      value={selectedProductId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedProductId(val);
                        const found = products.find((p) => p.id === val);
                        if (found) {
                          setCategory(found.category);
                          if (txType === 'sale' && found.salePrice > 0) {
                            setUnitValue(String(found.salePrice));
                          } else if (txType === 'purchase' && found.avgCost > 0) {
                            setUnitValue(String(found.avgCost));
                          }
                        }
                      }}
                      className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:border-emerald-700"
                    >
                      <option value="">Selecionar ou digitar novo...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.stockQty} un.)
                        </option>
                      ))}
                    </select>
                  </div>

                  {!selectedProductId && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nome do novo produto
                      </label>
                      <input
                        type="text"
                        value={newProductName}
                        onChange={(e) => setNewProductName(e.target.value)}
                        placeholder="Ex: Jaqueta Jeans"
                        className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Descrição
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      txType === 'expense'
                        ? 'Ex: Conta de energia elétrica'
                        : 'Descrição opcional'
                    }
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Categoria
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Ex: Vestuário, Aluguel, Frete"
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {isProductFlow && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Quantidade
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {txType === 'sale' ? 'Preço un. (R$)' : 'Custo un. (R$)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={unitValue}
                        onChange={(e) => setUnitValue(e.target.value)}
                        placeholder="0,00"
                        className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                  </>
                )}

                <div className={isProductFlow ? 'col-span-2 sm:col-span-1' : 'col-span-1 sm:col-span-2'}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Total (R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={
                      totalAmount ||
                      (isProductFlow && Number(quantity) > 0 && Number(unitValue) > 0
                        ? String((Number(quantity) * Number(unitValue)).toFixed(2))
                        : '')
                    }
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="0,00"
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>

                {!isProductFlow && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Data
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                )}
              </div>

              {isProductFlow && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Pagamento
                    </label>
                    <input
                      type="text"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      placeholder="Pix, Cartão, Dinheiro"
                      className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Data
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nome do produto
                  </label>
                  <input
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="Ex: Camiseta Algodão"
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Categoria
                  </label>
                  <input
                    type="text"
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    placeholder="Ex: Vestuário"
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estoque atual (un.)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estoque mínimo
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={prodMinStock}
                    onChange={(e) => setProdMinStock(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Custo médio (R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={prodAvgCost}
                    onChange={(e) => setProdAvgCost(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Preço de venda (R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={prodSalePrice}
                    onChange={(e) => setProdSalePrice(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>
            </>
          )}

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] sm:min-h-0 px-5 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
            >
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

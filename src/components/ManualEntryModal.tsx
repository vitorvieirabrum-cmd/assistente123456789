import { X } from 'lucide-react';
import { useState } from 'react';
import { todayISO } from '../lib/accounting';
import type { Product, TransactionType } from '../types';

interface ManualEntryModalProps {
  isOpen: boolean;
  initialMode: 'transaction' | 'product';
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
  }) => Promise<void>;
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
  ) => Promise<void>;
}

export function ManualEntryModal({
  isOpen,
  initialMode,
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
  const [txType, setTxType] = useState<TransactionType>('sale');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [newProductName, setNewProductName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitValue, setUnitValue] = useState('');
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

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isProductFlow = txType === 'sale' || txType === 'purchase';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (mode === 'product') {
        if (!prodName.trim()) {
          setError('Informe o nome do produto.');
          setIsSubmitting(false);
          return;
        }
        await onSaveProduct(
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
      } else {
        const qty = Math.max(0, Number(quantity) || 0);
        const unit = Math.max(0, Number(unitValue) || 0);
        const computedTotal =
          Number(totalAmount) > 0 ? Number(totalAmount) : qty * unit;

        if (computedTotal <= 0) {
          setError('Informe um valor total maior que zero.');
          setIsSubmitting(false);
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

        await onSaveTransaction({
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
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar registro.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="modal-title" className="font-display text-base font-semibold text-slate-900">
            {editingProduct ? 'Editar Mercadoria' : 'Lançamento Manual'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!editingProduct && (
          <div className="px-6 pt-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('transaction')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'transaction'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Movimentação Financeira
              </button>
              <button
                type="button"
                onClick={() => setMode('product')}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'product'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cadastrar Mercadoria
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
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
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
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
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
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
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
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
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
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
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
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
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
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
                        value={unitValue}
                        onChange={(e) => setUnitValue(e.target.value)}
                        placeholder="0,00"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                  </>
                )}

                <div className={isProductFlow ? '' : 'col-span-2'}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Total (R$)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      totalAmount ||
                      (isProductFlow && Number(quantity) > 0 && Number(unitValue) > 0
                        ? String((Number(quantity) * Number(unitValue)).toFixed(2))
                        : '')
                    }
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="0,00"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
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
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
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
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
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
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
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
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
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
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-700"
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
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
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
                    value={prodMinStock}
                    onChange={(e) => setProdMinStock(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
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
                    value={prodAvgCost}
                    onChange={(e) => setProdAvgCost(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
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
                    value={prodSalePrice}
                    onChange={(e) => setProdSalePrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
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

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { Pencil, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBRL, formatPct } from '../lib/accounting';
import type { Product, ProductMetrics } from '../types';

interface InventoryViewProps {
  productMetrics: ProductMetrics[];
  isLoading: boolean;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onQuickSale: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
}

export function InventoryView({
  productMetrics,
  isLoading,
  onAddProduct,
  onEditProduct,
  onQuickSale,
  onDeleteProduct,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ok' | 'low' | 'out'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return productMetrics.filter((pm) => {
      if (statusFilter !== 'all' && pm.stockStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        pm.product.name.toLowerCase().includes(q) ||
        pm.product.category.toLowerCase().includes(q)
      );
    });
  }, [productMetrics, search, statusFilter]);

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900">
            Controle de Mercadorias &amp; Margens
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Custo médio ponderado, margem por unidade e situação do estoque
          </p>
        </div>

        <button
          type="button"
          onClick={onAddProduct}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar Mercadoria</span>
        </button>
      </div>

      <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto ou categoria..."
            className="w-full min-h-[42px] sm:min-h-0 pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'ok', label: 'Normal' },
            { id: 'low', label: 'Baixo' },
            { id: 'out', label: 'Esgotado' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="p-4 sm:p-6 space-y-3 animate-pulse">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 sm:p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            {productMetrics.length === 0
              ? 'Nenhuma mercadoria cadastrada ainda'
              : 'Nenhum produto corresponde aos filtros'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {productMetrics.length === 0
              ? 'Clique em "Cadastrar Mercadoria" ou lance uma compra para começar.'
              : 'Tente limpar a busca ou selecionar outro filtro de estoque.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile adaptive cards */}
          <ul className="md:hidden divide-y divide-slate-200">
            {filtered.map((pm) => {
              const statusText =
                pm.stockStatus === 'out'
                  ? 'Esgotado'
                  : pm.stockStatus === 'low'
                  ? 'Estoque baixo'
                  : 'Normal';
              const statusColor =
                pm.stockStatus === 'out'
                  ? 'text-red-700'
                  : pm.stockStatus === 'low'
                  ? 'text-amber-700'
                  : 'text-emerald-700';

              return (
                <li key={pm.product.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {pm.product.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {pm.product.category} · <span className={statusColor}>{statusText}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {pm.product.stockQty} un.
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Mín. {pm.product.minStock}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-lg p-2.5">
                    <div>
                      <span className="text-slate-500 block">Custo Médio</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatBRL(pm.product.avgCost)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Venda</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {pm.product.salePrice > 0 ? formatBRL(pm.product.salePrice) : '—'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">Margem</span>
                      <span className="font-mono tabular-nums font-medium text-emerald-700">
                        {pm.product.salePrice > 0 ? formatPct(pm.marginPct) : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      Lucro: <strong className="text-slate-900">{formatBRL(pm.realizedProfit)}</strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onQuickSale(pm.product)}
                        className="inline-flex items-center gap-1 min-h-[44px] px-3 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Vender</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditProduct(pm.product)}
                        aria-label={`Editar ${pm.product.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(pm.product.id)}
                        aria-label={`Excluir ${pm.product.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-red-600 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-500">
                  <th className="py-2.5 px-6">Produto</th>
                  <th className="py-2.5 px-4">Situação</th>
                  <th className="py-2.5 px-4 text-right">Estoque</th>
                  <th className="py-2.5 px-4 text-right">Custo Médio</th>
                  <th className="py-2.5 px-4 text-right">Preço Venda</th>
                  <th className="py-2.5 px-4 text-right">Margem Unit.</th>
                  <th className="py-2.5 px-4 text-right">Valor em Estoque</th>
                  <th className="py-2.5 px-4 text-right">Lucro Realizado</th>
                  <th className="py-2.5 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((pm) => {
                  const statusText =
                    pm.stockStatus === 'out'
                      ? 'Esgotado'
                      : pm.stockStatus === 'low'
                      ? 'Estoque baixo'
                      : 'Normal';
                  const statusColor =
                    pm.stockStatus === 'out'
                      ? 'text-red-700'
                      : pm.stockStatus === 'low'
                      ? 'text-amber-700'
                      : 'text-emerald-700';

                  return (
                    <tr key={pm.product.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-6">
                        <div className="font-medium text-slate-900">{pm.product.name}</div>
                        <div className="text-xs text-slate-500">
                          {pm.product.category} · Mín. {pm.product.minStock} un.
                        </div>
                      </td>
                      <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${statusColor}`}>
                        {statusText}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {pm.product.stockQty} un.
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatBRL(pm.product.avgCost)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {pm.product.salePrice > 0 ? formatBRL(pm.product.salePrice) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {pm.product.salePrice > 0 ? (
                          <div>
                            <span
                              className={`font-medium ${
                                pm.marginPct >= 30
                                  ? 'text-emerald-700'
                                  : pm.marginPct > 0
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {formatPct(pm.marginPct)}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {formatBRL(pm.unitMargin)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {formatBRL(pm.stockCostValue)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        <div>{formatBRL(pm.realizedProfit)}</div>
                        <div className="text-[11px] font-normal text-slate-500">
                          {pm.soldQty} vend.
                        </div>
                      </td>
                      <td className="py-3 px-6 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onQuickSale(pm.product)}
                            title="Registrar venda"
                            aria-label={`Registrar venda de ${pm.product.name}`}
                            className="p-1.5 text-emerald-700 hover:text-emerald-900 rounded hover:bg-emerald-50 cursor-pointer"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProduct(pm.product)}
                            title="Editar produto"
                            aria-label={`Editar ${pm.product.name}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(pm.product.id)}
                            title="Excluir produto"
                            aria-label={`Excluir ${pm.product.name}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

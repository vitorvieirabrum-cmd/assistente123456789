import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBRL, formatPct } from '../lib/accounting';
import type { Product, ProductMetrics } from '../types';

interface InventoryViewProps {
  productMetrics: ProductMetrics[];
  isLoading: boolean;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => Promise<void>;
}

export function InventoryView({
  productMetrics,
  isLoading,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ok' | 'low' | 'out'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await onDeleteProduct(id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Controle de Mercadorias &amp; Margens
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Custo médio ponderado, margem de lucro por unidade e situação do estoque
          </p>
        </div>

        <button
          type="button"
          onClick={onAddProduct}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar Mercadoria</span>
        </button>
      </div>

      <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto ou categoria..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start md:self-auto">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'ok', label: 'Normal' },
            { id: 'low', label: 'Estoque baixo' },
            { id: 'out', label: 'Esgotado' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
        <div className="p-6 space-y-3 animate-pulse">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-10 bg-slate-100 rounded" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            {productMetrics.length === 0
              ? 'Nenhuma mercadoria cadastrada ainda'
              : 'Nenhum produto corresponde aos filtros'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {productMetrics.length === 0
              ? 'Diga ao assistente no chat o que você comprou ou cadastre manualmente.'
              : 'Tente limpar a busca ou selecionar outro filtro de estoque.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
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
                      <div className="inline-flex items-center gap-2">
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
                          disabled={deletingId === pm.product.id}
                          onClick={() => void handleDelete(pm.product.id)}
                          title="Excluir produto"
                          aria-label={`Excluir ${pm.product.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-700 rounded hover:bg-red-50 cursor-pointer disabled:opacity-50"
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
      )}
    </section>
  );
}

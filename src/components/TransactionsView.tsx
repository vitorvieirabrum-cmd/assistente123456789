import { Download, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBRL, formatDateBR } from '../lib/accounting';
import type { Transaction, TransactionType } from '../types';

interface TransactionsViewProps {
  transactions: Transaction[];
  isLoading: boolean;
  onDeleteTransaction: (id: string) => void;
  onNewEntry: () => void;
}

const TYPE_LABELS: Record<TransactionType, string> = {
  sale: 'Venda',
  purchase: 'Compra',
  expense: 'Despesa',
  income: 'Entrada',
  adjustment: 'Ajuste',
};

export function TransactionsView({
  transactions,
  isLoading,
  onDeleteTransaction,
  onNewEntry,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (!q) return true;
      return (
        tx.description.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        (tx.productName ?? '').toLowerCase().includes(q)
      );
    });
  }, [transactions, search, typeFilter]);

  function handleExportCsv() {
    const header = [
      'Data',
      'Tipo',
      'Descrição',
      'Categoria',
      'Produto',
      'Quantidade',
      'Valor (R$)',
      'Pagamento',
    ];
    const rows = filtered.map((tx) => [
      tx.date,
      TYPE_LABELS[tx.type],
      `"${tx.description.replace(/"/g, '""')}"`,
      `"${tx.category.replace(/"/g, '""')}"`,
      `"${(tx.productName ?? '').replace(/"/g, '""')}"`,
      String(tx.quantity ?? ''),
      tx.totalAmount.toFixed(2).replace('.', ','),
      `"${(tx.paymentMethod ?? '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `contaclara-movimentacoes-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900">
            Extrato de Movimentações
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Histórico completo de vendas, compras de estoque, despesas e entradas
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          <span>Exportar CSV</span>
        </button>
      </div>

      <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="relative flex-1 xl:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar descrição, produto ou categoria..."
            className="w-full min-h-[42px] sm:min-h-0 pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {[
            { id: 'all', label: 'Todas' },
            { id: 'sale', label: 'Vendas' },
            { id: 'purchase', label: 'Compras' },
            { id: 'expense', label: 'Despesas' },
            { id: 'income', label: 'Entradas' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id as typeof typeFilter)}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === tab.id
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
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 sm:p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            {transactions.length === 0
              ? 'Nenhuma movimentação registrada ainda'
              : 'Nenhum lançamento encontrado para este filtro'}
          </p>
          {transactions.length === 0 && (
            <button
              type="button"
              onClick={onNewEntry}
              className="mt-4 min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
            >
              Registrar Primeiro Lançamento
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile adaptive list */}
          <ul className="md:hidden divide-y divide-slate-200">
            {filtered.map((tx) => {
              const isInflow = tx.type === 'sale' || tx.type === 'income';
              const isOutflow = tx.type === 'purchase' || tx.type === 'expense';
              return (
                <li key={tx.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {tx.description}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {formatDateBR(tx.date)} ·{' '}
                      <span
                        className={
                          isInflow
                            ? 'text-emerald-700 font-medium'
                            : isOutflow
                            ? 'text-red-700 font-medium'
                            : 'text-slate-500'
                        }
                      >
                        {TYPE_LABELS[tx.type]}
                      </span>{' '}
                      · {tx.category}
                      {tx.quantity !== undefined ? ` · ${tx.quantity} un.` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right font-mono tabular-nums text-sm font-semibold">
                      {tx.type === 'adjustment' ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span className={isInflow ? 'text-emerald-700' : 'text-red-700'}>
                          {isInflow ? '+' : '-'}
                          {formatBRL(tx.totalAmount)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx.id)}
                      aria-label={`Excluir ${tx.description}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-500">
                  <th className="py-2.5 px-6">Data</th>
                  <th className="py-2.5 px-4">Descrição</th>
                  <th className="py-2.5 px-4">Tipo</th>
                  <th className="py-2.5 px-4">Categoria</th>
                  <th className="py-2.5 px-4 text-right">Qtd.</th>
                  <th className="py-2.5 px-4 text-right">Valor</th>
                  <th className="py-2.5 px-6 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((tx) => {
                  const isInflow = tx.type === 'sale' || tx.type === 'income';
                  const isOutflow = tx.type === 'purchase' || tx.type === 'expense';

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-6 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatDateBR(tx.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{tx.description}</div>
                        {tx.paymentMethod && (
                          <div className="text-xs text-slate-500">{tx.paymentMethod}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            isInflow
                              ? 'text-emerald-700'
                              : isOutflow
                              ? 'text-red-700'
                              : 'text-slate-500'
                          }
                        >
                          {TYPE_LABELS[tx.type]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{tx.category}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {tx.quantity !== undefined ? `${tx.quantity} un.` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap">
                        {tx.type === 'adjustment' ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <span className={isInflow ? 'text-emerald-700' : 'text-red-700'}>
                            {isInflow ? '+' : '-'}
                            {formatBRL(tx.totalAmount)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          title="Excluir movimentação"
                          aria-label={`Excluir ${tx.description}`}
                          className="p-1.5 text-slate-400 hover:text-red-700 rounded hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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

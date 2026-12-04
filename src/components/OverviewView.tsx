import { AlertTriangle, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { formatBRL, formatDateBR, formatPct } from '../lib/accounting';
import type { FinancialSummary, NavTab, ProductMetrics, Transaction } from '../types';

interface OverviewViewProps {
  summary: FinancialSummary;
  productMetrics: ProductMetrics[];
  transactions: Transaction[];
  isLoading: boolean;
  onNavigate: (tab: NavTab) => void;
  onLoadExample: () => void;
  onNewEntry: () => void;
}

export function OverviewView({
  summary,
  productMetrics,
  transactions,
  isLoading,
  onNavigate,
  onLoadExample,
  onNewEntry,
}: OverviewViewProps) {
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6 animate-pulse space-y-4">
        <div className="h-5 w-48 bg-slate-200 rounded" />
        <div className="h-36 bg-slate-100 rounded" />
        <div className="h-44 bg-slate-100 rounded" />
      </div>
    );
  }

  const isEmpty = productMetrics.length === 0 && transactions.length === 0;

  if (isEmpty) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-10">
        <div className="max-w-xl">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
            Seu controle financeiro e de estoque começa aqui
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Cadastre suas mercadorias e registre compras de reposição, vendas, entradas de dinheiro e despesas operacionais. O sistema calcula automaticamente o custo médio, margens de lucro, valor imobilizado em estoque e saldo em caixa.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={onNewEntry}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Registrar Primeiro Lançamento
            </button>
            <button
              type="button"
              onClick={onLoadExample}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Carregar loja de exemplo
            </button>
          </div>
        </div>
      </div>
    );
  }

  const alertProducts = productMetrics.filter(
    (pm) => pm.stockStatus === 'low' || pm.stockStatus === 'out'
  );
  const topProducts = [...productMetrics]
    .sort((a, b) => b.realizedProfit - a.realizedProfit || b.marginPct - a.marginPct)
    .slice(0, 5);
  const recentTx = transactions.slice(0, 6);

  const maxBarRef = Math.max(
    summary.totalInflows,
    summary.totalCogs + summary.operatingExpenses,
    summary.inventoryRetailValue,
    1
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {alertProducts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>{alertProducts.length}</strong>{' '}
              {alertProducts.length === 1
                ? 'mercadoria precisa de reposição:'
                : 'mercadorias precisam de reposição:'}{' '}
              {alertProducts
                .slice(0, 3)
                .map((pm) => `${pm.product.name} (${pm.product.stockQty} un.)`)
                .join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="self-start sm:self-auto text-xs font-medium text-amber-900 underline underline-offset-2 hover:text-amber-700 whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Ver estoque
          </button>
        </div>
      )}

      {/* Visual Financial Structure */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Composição do Resultado &amp; Mercadorias
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparativo entre entradas, custo das mercadorias, despesas e capital em estoque
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('balance')}
            className="self-start sm:self-auto text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Abrir balanço completo
          </button>
        </div>

        <div className="space-y-4">
          {[
            {
              label: 'Entradas Totais (Vendas + Outras Receitas)',
              value: summary.totalInflows,
              barColor: 'bg-emerald-600',
            },
            {
              label: 'Custo das Mercadorias Vendidas (CMV)',
              value: summary.totalCogs,
              barColor: 'bg-slate-600',
            },
            {
              label: 'Despesas Operacionais',
              value: summary.operatingExpenses,
              barColor: 'bg-red-600',
            },
            {
              label: 'Potencial de Venda do Estoque Atual',
              value: summary.inventoryRetailValue,
              barColor: 'bg-amber-600',
            },
          ].map((row) => {
            const widthPct = Math.min(100, Math.max(2, (row.value / maxBarRef) * 100));
            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-700 min-w-0 truncate">
                    {row.label}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {formatBRL(row.value)}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className={`h-full ${row.barColor} transition-all duration-300`}
                    style={{ width: `${row.value === 0 ? 0 : widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6">
        {/* Top Products & Margins */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Desempenho por Mercadoria
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Estoque, margem unitária e lucro realizado
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer py-1"
            >
              Ver catálogo
            </button>
          </div>

          {topProducts.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              Nenhum produto cadastrado ainda.
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <ul className="md:hidden divide-y divide-slate-200">
                {topProducts.map((pm) => (
                  <li key={pm.product.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {pm.product.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {pm.product.category} · {pm.soldQty} vendidas
                        </p>
                      </div>
                      <span
                        className={`text-xs font-mono tabular-nums font-medium shrink-0 ${
                          pm.stockStatus === 'out'
                            ? 'text-red-700'
                            : pm.stockStatus === 'low'
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {pm.product.stockQty} un.
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <span className="text-slate-500 block">Venda</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {pm.product.salePrice > 0 ? formatBRL(pm.product.salePrice) : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Margem</span>
                        <span className="font-mono tabular-nums font-medium text-emerald-700">
                          {pm.product.salePrice > 0 ? formatPct(pm.marginPct) : '—'}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block">Lucro</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatBRL(pm.realizedProfit)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-500">
                      <th className="py-2.5 px-6">Mercadoria</th>
                      <th className="py-2.5 px-3 text-right">Estoque</th>
                      <th className="py-2.5 px-3 text-right">Custo</th>
                      <th className="py-2.5 px-3 text-right">Venda</th>
                      <th className="py-2.5 px-3 text-right">Margem</th>
                      <th className="py-2.5 px-6 text-right">Lucro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {topProducts.map((pm) => (
                      <tr key={pm.product.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-6">
                          <div className="font-medium text-slate-900">{pm.product.name}</div>
                          <div className="text-xs text-slate-500">
                            {pm.product.category} · {pm.soldQty} un. vendidas
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={
                              pm.stockStatus === 'out'
                                ? 'text-red-700 font-medium'
                                : pm.stockStatus === 'low'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-900'
                            }
                          >
                            {pm.product.stockQty} un.
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatBRL(pm.product.avgCost)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {pm.product.salePrice > 0 ? formatBRL(pm.product.salePrice) : '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {pm.product.salePrice > 0 ? (
                            <span
                              className={
                                pm.marginPct >= 30
                                  ? 'text-emerald-700 font-medium'
                                  : pm.marginPct > 0
                                  ? 'text-amber-700 font-medium'
                                  : 'text-red-700 font-medium'
                              }
                            >
                              {formatPct(pm.marginPct)}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatBRL(pm.realizedProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* Recent Transactions */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Movimentações Recentes
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Últimos lançamentos de caixa e estoque
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer py-1"
            >
              Ver extrato
            </button>
          </div>

          {recentTx.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              Nenhuma movimentação registrada até o momento.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {recentTx.map((tx) => {
                const isInflow = tx.type === 'sale' || tx.type === 'income';
                const isOutflow = tx.type === 'purchase' || tx.type === 'expense';
                const typeLabel =
                  tx.type === 'sale'
                    ? 'Venda'
                    : tx.type === 'purchase'
                    ? 'Compra'
                    : tx.type === 'expense'
                    ? 'Despesa'
                    : tx.type === 'income'
                    ? 'Entrada'
                    : 'Ajuste';

                return (
                  <li
                    key={tx.id}
                    className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      {isInflow ? (
                        <ArrowUpRight className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : isOutflow ? (
                        <ArrowDownRight className="w-4 h-4 text-red-700 shrink-0" />
                      ) : (
                        <span className="w-4 text-center text-slate-400 shrink-0">·</span>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {tx.description}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {formatDateBR(tx.date)} · {typeLabel} · {tx.category}
                          {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-xs sm:text-sm font-medium shrink-0">
                      {tx.type === 'adjustment' ? (
                        <span className="text-slate-500">Ajuste</span>
                      ) : (
                        <span className={isInflow ? 'text-emerald-700' : 'text-red-700'}>
                          {isInflow ? '+' : '-'}
                          {formatBRL(tx.totalAmount)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

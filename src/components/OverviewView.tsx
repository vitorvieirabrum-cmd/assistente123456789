import { ArrowDownRight, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { formatBRL, formatDateBR, formatPct } from '../lib/accounting';
import type { FinancialSummary, NavTab, ProductMetrics, Transaction } from '../types';

interface OverviewViewProps {
  summary: FinancialSummary;
  productMetrics: ProductMetrics[];
  transactions: Transaction[];
  isLoading: boolean;
  onNavigate: (tab: NavTab) => void;
  onLoadExample: () => Promise<void>;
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
      <div className="bg-white border border-slate-200 rounded-lg p-6 animate-pulse space-y-4">
        <div className="h-5 w-48 bg-slate-200 rounded" />
        <div className="h-36 bg-slate-100 rounded" />
        <div className="h-44 bg-slate-100 rounded" />
      </div>
    );
  }

  const isEmpty = productMetrics.length === 0 && transactions.length === 0;

  if (isEmpty) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 sm:p-10">
        <div className="max-w-xl">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Seu balanço financeiro e de estoque começa aqui
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Converse com o assistente ao lado descrevendo suas compras de mercadorias, vendas, entradas e despesas do dia a dia. O painel calcula automaticamente o custo médio, margens de lucro, valor imobilizado em estoque e o saldo em caixa.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onNewEntry}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Registrar Primeiro Lançamento
            </button>
            <button
              type="button"
              onClick={() => void onLoadExample()}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
    <div className="space-y-6">
      {alertProducts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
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
            className="text-xs font-medium text-amber-900 underline underline-offset-2 hover:text-amber-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver estoque
          </button>
        </div>
      )}

      {/* Visual Financial Structure */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Composição do Resultado &amp; Mercadorias
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparativo direto entre entradas, custo das mercadorias, despesas e capital em estoque
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('balance')}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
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
                <div className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="font-medium text-slate-700">{row.label}</span>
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

      {/* Top Products & Margins */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Desempenho por Mercadoria
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Estoque disponível, margem unitária e lucro realizado por produto
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Gerenciar catálogo
          </button>
        </div>

        {topProducts.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Nenhum produto cadastrado ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-500">
                  <th className="py-2.5 px-6">Mercadoria</th>
                  <th className="py-2.5 px-4 text-right">Estoque</th>
                  <th className="py-2.5 px-4 text-right">Custo Médio</th>
                  <th className="py-2.5 px-4 text-right">Preço Venda</th>
                  <th className="py-2.5 px-4 text-right">Margem</th>
                  <th className="py-2.5 px-6 text-right">Lucro Realizado</th>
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
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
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
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatBRL(pm.product.avgCost)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {pm.product.salePrice > 0 ? formatBRL(pm.product.salePrice) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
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
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatBRL(pm.realizedProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Transactions */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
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
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver extrato completo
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
                  ? 'Compra de estoque'
                  : tx.type === 'expense'
                  ? 'Despesa'
                  : tx.type === 'income'
                  ? 'Entrada'
                  : 'Ajuste';

              return (
                <li
                  key={tx.id}
                  className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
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
                  <div className="font-mono tabular-nums text-sm font-medium shrink-0">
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
  );
}

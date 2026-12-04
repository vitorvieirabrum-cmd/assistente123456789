import { useState } from 'react';
import { formatBRL, formatPct } from '../lib/accounting';
import type { FinancialSummary, ProductMetrics } from '../types';

interface BalanceSheetViewProps {
  summary: FinancialSummary;
  productMetrics: ProductMetrics[];
  onLoadExample: () => void;
  onResetAll: () => void;
}

export function BalanceSheetView({
  summary,
  productMetrics,
  onLoadExample,
  onResetAll,
}: BalanceSheetViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* DRE Gerencial & Inventário Patrimonial */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Demonstrativo de Resultado (DRE Gerencial)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Apuração de lucro bruto, despesas operacionais e resultado líquido
            </p>
          </div>

          <dl className="divide-y divide-slate-200 text-xs sm:text-sm">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-slate-700">
                Receita Bruta de Vendas ({summary.salesCount} vendas)
              </dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                {formatBRL(summary.salesRevenue)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-slate-700">(-) Custo das Mercadorias Vendidas (CMV)</dt>
              <dd className="font-mono tabular-nums text-red-700 shrink-0">
                -{formatBRL(summary.totalCogs)}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3 bg-slate-50 -mx-4 sm:-mx-6 px-4 sm:px-6">
              <dt className="font-semibold text-slate-900">
                (=) Lucro Bruto · {formatPct(summary.grossMarginPct)}
              </dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                {formatBRL(summary.grossProfit)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-slate-700">(+) Outras Entradas Financeiras</dt>
              <dd className="font-mono tabular-nums text-emerald-700 shrink-0">
                +{formatBRL(summary.otherIncome)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-slate-700">
                (-) Despesas Operacionais ({summary.expensesCount} lanç.)
              </dt>
              <dd className="font-mono tabular-nums text-red-700 shrink-0">
                -{formatBRL(summary.operatingExpenses)}
              </dd>
            </div>
            <div className="pt-3 flex items-center justify-between gap-3">
              <dt className="font-display font-semibold text-slate-900">
                (=) Resultado Líquido · {formatPct(summary.netMarginPct)}
              </dt>
              <dd
                className={`font-mono tabular-nums text-sm sm:text-base font-bold shrink-0 ${
                  summary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatBRL(summary.netProfit)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-4 sm:p-6">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Balanço Patrimonial do Estoque &amp; Despesas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Capital investido em mercadorias e distribuição de gastos
            </p>
          </div>

          <dl className="divide-y divide-slate-200 text-xs sm:text-sm">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-slate-700">
                Capital em Estoque ({summary.totalUnitsInStock} un.)
              </dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                {formatBRL(summary.inventoryCostValue)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-slate-700">Potencial de Venda do Estoque</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                {formatBRL(summary.inventoryRetailValue)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-slate-700">Lucro Bruto Projetado no Estoque</dt>
              <dd className="font-mono tabular-nums font-semibold text-emerald-700 shrink-0">
                {formatBRL(summary.inventoryPotentialProfit)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <dt className="text-slate-700">Total Investido em Compras</dt>
              <dd className="font-mono tabular-nums text-slate-700 shrink-0">
                {formatBRL(summary.totalPurchases)}
              </dd>
            </div>
          </dl>

          {summary.expensesByCategory.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-200">
              <h3 className="text-xs font-semibold text-slate-700 mb-3">
                Despesas por Categoria
              </h3>
              <div className="space-y-2.5">
                {summary.expensesByCategory.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700 truncate">{cat.category}</span>
                      <span className="font-mono tabular-nums text-slate-900 shrink-0">
                        {formatBRL(cat.amount)} ({formatPct(cat.pct)})
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-700"
                        style={{ width: `${Math.max(2, cat.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Rentabilidade por Mercadoria */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Matriz de Margens e Lucratividade por Mercadoria
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Margem sobre venda, markup sobre custo e potencial de retorno do estoque atual
          </p>
        </div>

        {productMetrics.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Cadastre ou registre compras e vendas de mercadorias para visualizar a matriz de lucratividade.
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <ul className="md:hidden divide-y divide-slate-200">
              {[...productMetrics]
                .sort((a, b) => b.realizedProfit - a.realizedProfit)
                .map((pm) => (
                  <li key={pm.product.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{pm.product.name}</p>
                        <p className="text-xs text-slate-500">
                          {pm.product.stockQty} un. em estoque · {pm.soldQty} vendidas
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-emerald-700">
                        {pm.product.salePrice > 0 ? formatPct(pm.marginPct) : '—'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-lg p-2.5">
                      <div>
                        <span className="text-slate-500 block">Custo / Venda</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {formatBRL(pm.product.avgCost)} /{' '}
                          {pm.product.salePrice > 0 ? formatBRL(pm.product.salePrice) : '—'}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block">Markup</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {pm.product.avgCost > 0 && pm.product.salePrice > 0
                            ? formatPct(pm.markupPct)
                            : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Lucro Realizado</span>
                        <span className="font-mono tabular-nums font-semibold text-emerald-700">
                          {formatBRL(pm.realizedProfit)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block">Lucro Potencial</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {formatBRL(pm.stockPotentialProfit)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
            </ul>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-medium text-slate-500">
                    <th className="py-2.5 px-6">Mercadoria</th>
                    <th className="py-2.5 px-4 text-right">Custo Médio</th>
                    <th className="py-2.5 px-4 text-right">Preço Venda</th>
                    <th className="py-2.5 px-4 text-right">Margem %</th>
                    <th className="py-2.5 px-4 text-right">Markup %</th>
                    <th className="py-2.5 px-4 text-right">Receita Realizada</th>
                    <th className="py-2.5 px-4 text-right">Lucro Realizado</th>
                    <th className="py-2.5 px-6 text-right">Lucro Potencial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {[...productMetrics]
                    .sort((a, b) => b.realizedProfit - a.realizedProfit)
                    .map((pm) => (
                      <tr key={pm.product.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-6">
                          <div className="font-medium text-slate-900">{pm.product.name}</div>
                          <div className="text-xs text-slate-500">
                            {pm.product.stockQty} un. em estoque · {pm.soldQty} vendidas
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatBRL(pm.product.avgCost)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          {pm.product.salePrice > 0 ? formatBRL(pm.product.salePrice) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                          {pm.product.salePrice > 0 ? (
                            <span
                              className={
                                pm.marginPct >= 30
                                  ? 'text-emerald-700'
                                  : pm.marginPct > 0
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                              }
                            >
                              {formatPct(pm.marginPct)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {pm.product.avgCost > 0 && pm.product.salePrice > 0
                            ? formatPct(pm.markupPct)
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          {formatBRL(pm.realizedRevenue)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-emerald-700">
                          {formatBRL(pm.realizedProfit)}
                        </td>
                        <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-900">
                          {formatBRL(pm.stockPotentialProfit)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Workspace Data Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onLoadExample}
          className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg cursor-pointer"
        >
          Restaurar dados de exemplo
        </button>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[40px] px-2 text-xs text-slate-500 hover:text-red-700 underline underline-offset-2 cursor-pointer"
          >
            Zerar todos os dados
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-600">Apagar tudo?</span>
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
              }}
              className="min-h-[40px] px-3 py-1.5 font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
            >
              Confirmar limpeza
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[40px] px-2 py-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

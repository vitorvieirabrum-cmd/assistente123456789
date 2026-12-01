import { FileSpreadsheet, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { formatBRL, formatPct } from '../lib/accounting';
import type { ExecutiveAnalysis, FinancialSummary, ProductMetrics } from '../types';

interface BalanceSheetViewProps {
  summary: FinancialSummary;
  productMetrics: ProductMetrics[];
  analysis: ExecutiveAnalysis | null;
  onRequestAnalysis: () => Promise<void>;
  onResetAll: () => Promise<void>;
}

export function BalanceSheetView({
  summary,
  productMetrics,
  analysis,
  onRequestAnalysis,
  onResetAll,
}: BalanceSheetViewProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  async function handleGenerateAnalysis() {
    setIsAnalyzing(true);
    setAnalysisError(null);
    try {
      await onRequestAnalysis();
    } catch (err: unknown) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Não foi possível gerar o diagnóstico agora.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* DRE Gerencial & Inventário Patrimonial */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Demonstrativo de Resultado (DRE Gerencial)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Apuração de lucro bruto, despesas operacionais e resultado líquido
            </p>
          </div>

          <dl className="divide-y divide-slate-200 text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-700">Receita Bruta de Vendas ({summary.salesCount} vendas)</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {formatBRL(summary.salesRevenue)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-700">(-) Custo das Mercadorias Vendidas (CMV)</dt>
              <dd className="font-mono tabular-nums text-red-700">
                -{formatBRL(summary.totalCogs)}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4 bg-slate-50 -mx-6 px-6">
              <dt className="font-semibold text-slate-900">
                (=) Lucro Bruto · Margem {formatPct(summary.grossMarginPct)}
              </dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900">
                {formatBRL(summary.grossProfit)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-700">(+) Outras Entradas Financeiras</dt>
              <dd className="font-mono tabular-nums text-emerald-700">
                +{formatBRL(summary.otherIncome)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-700">
                (-) Despesas Operacionais ({summary.expensesCount} lanç.)
              </dt>
              <dd className="font-mono tabular-nums text-red-700">
                -{formatBRL(summary.operatingExpenses)}
              </dd>
            </div>
            <div className="pt-3 flex items-center justify-between gap-4">
              <dt className="font-display font-semibold text-slate-900">
                (=) Resultado Líquido · Margem {formatPct(summary.netMarginPct)}
              </dt>
              <dd
                className={`font-mono tabular-nums text-base font-bold ${
                  summary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatBRL(summary.netProfit)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Balanço Patrimonial do Estoque &amp; Despesas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Capital investido em mercadorias e distribuição de gastos
            </p>
          </div>

          <dl className="divide-y divide-slate-200 text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-700">
                Capital Imobilizado em Estoque ({summary.totalUnitsInStock} un.)
              </dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {formatBRL(summary.inventoryCostValue)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-700">Potencial de Venda do Estoque Atual</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {formatBRL(summary.inventoryRetailValue)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-700">Lucro Bruto Projetado no Estoque</dt>
              <dd className="font-mono tabular-nums font-semibold text-emerald-700">
                {formatBRL(summary.inventoryPotentialProfit)}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-700">Total Investido em Compras de Reposição</dt>
              <dd className="font-mono tabular-nums text-slate-700">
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
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700">{cat.category}</span>
                      <span className="font-mono tabular-nums text-slate-900">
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
        <div className="px-6 py-4 border-b border-slate-200">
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
          <div className="overflow-x-auto">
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
                  <th className="py-2.5 px-6 text-right">Lucro Potencial (Estoque)</th>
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
        )}
      </section>

      {/* Diagnóstico Executivo com IA */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Diagnóstico Executivo com IA
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Avaliação automática das suas margens, risco de ruptura de estoque e saúde de caixa
            </p>
          </div>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => void handleGenerateAnalysis()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {isAnalyzing ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            )}
            <span>{isAnalyzing ? 'Gerando diagnóstico...' : 'Gerar Diagnóstico'}</span>
          </button>
        </div>

        {analysisError && (
          <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
            {analysisError}
          </p>
        )}

        {analysis && (
          <div className="mt-5 pt-5 border-t border-slate-200 space-y-5">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                {analysis.headline}
              </h3>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{analysis.summary}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <div>
                <h4 className="text-xs font-semibold text-emerald-700 mb-2">Pontos Fortes</h4>
                <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                  {analysis.highlights.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-amber-700 mb-2">Alertas e Gargalos</h4>
                <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                  {analysis.risks.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-900 mb-2">Próximos Passos</h4>
                <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                  {analysis.recommendations.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Workspace Reset */}
      <div className="flex items-center justify-end pt-2">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="text-xs text-slate-500 hover:text-red-700 underline underline-offset-2 cursor-pointer"
          >
            Zerar todos os dados do painel
          </button>
        ) : (
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-600">Tem certeza que deseja apagar tudo?</span>
            <button
              type="button"
              onClick={async () => {
                await onResetAll();
                setConfirmReset(false);
              }}
              className="px-3 py-1.5 font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
            >
              Confirmar limpeza
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-2 py-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

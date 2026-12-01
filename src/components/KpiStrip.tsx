import { formatBRL, formatPct } from '../lib/accounting';
import type { FinancialSummary } from '../types';

interface KpiStripProps {
  summary: FinancialSummary;
  isLoading: boolean;
}

export function KpiStrip({ summary, isLoading }: KpiStripProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white border border-slate-200 rounded-lg p-5 animate-pulse"
          >
            <div className="h-3.5 w-24 bg-slate-200 rounded mb-3" />
            <div className="h-7 w-32 bg-slate-200 rounded mb-2" />
            <div className="h-3 w-40 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  const cashPositive = summary.cashBalance >= 0;
  const netPositive = summary.netProfit >= 0;

  return (
    <section aria-label="Indicadores principais" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <p className="text-xs font-medium text-slate-500">Saldo em Caixa</p>
        <p
          className={`mt-2 font-mono tabular-nums text-2xl font-semibold tracking-tight ${
            cashPositive ? 'text-slate-900' : 'text-red-700'
          }`}
        >
          {formatBRL(summary.cashBalance)}
        </p>
        <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums truncate">
          Entradas {formatBRL(summary.totalInflows)} · Saídas {formatBRL(summary.totalOutflows)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <p className="text-xs font-medium text-slate-500">Lucro Bruto (Vendas)</p>
        <p className="mt-2 font-mono tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
          {formatBRL(summary.grossProfit)}
        </p>
        <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums truncate">
          Margem bruta {formatPct(summary.grossMarginPct)} · CMV {formatBRL(summary.totalCogs)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <p className="text-xs font-medium text-slate-500">Valor em Estoque</p>
        <p className="mt-2 font-mono tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
          {formatBRL(summary.inventoryCostValue)}
        </p>
        <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums truncate">
          {summary.totalUnitsInStock} un. em {summary.totalSkus} itens · Venda {formatBRL(summary.inventoryRetailValue)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <p className="text-xs font-medium text-slate-500">Resultado Líquido</p>
        <p
          className={`mt-2 font-mono tabular-nums text-2xl font-semibold tracking-tight ${
            summary.totalInflows === 0 && summary.operatingExpenses === 0
              ? 'text-slate-900'
              : netPositive
              ? 'text-emerald-700'
              : 'text-red-700'
          }`}
        >
          {formatBRL(summary.netProfit)}
        </p>
        <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums truncate">
          Margem líq. {formatPct(summary.netMarginPct)} · Despesas {formatBRL(summary.operatingExpenses)}
        </p>
      </div>
    </section>
  );
}

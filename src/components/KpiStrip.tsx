import { formatBRL, formatPct } from '../lib/accounting';
import type { FinancialSummary } from '../types';

interface KpiStripProps {
  summary: FinancialSummary;
  isLoading: boolean;
}

export function KpiStrip({ summary, isLoading }: KpiStripProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-5 animate-pulse"
          >
            <div className="h-3.5 w-20 bg-slate-200 rounded mb-3" />
            <div className="h-6 sm:h-7 w-28 bg-slate-200 rounded mb-2" />
            <div className="h-3 w-32 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  const cashPositive = summary.cashBalance >= 0;
  const netPositive = summary.netProfit >= 0;

  return (
    <section
      aria-label="Indicadores principais"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-5 min-w-0">
        <p className="text-xs font-medium text-slate-500 truncate">Saldo em Caixa</p>
        <p
          className={`mt-1.5 sm:mt-2 font-mono tabular-nums text-lg sm:text-2xl font-semibold tracking-tight truncate ${
            cashPositive ? 'text-slate-900' : 'text-red-700'
          }`}
        >
          {formatBRL(summary.cashBalance)}
        </p>
        <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums truncate">
          Ent. {formatBRL(summary.totalInflows)} · Saí. {formatBRL(summary.totalOutflows)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-5 min-w-0">
        <p className="text-xs font-medium text-slate-500 truncate">Lucro Bruto</p>
        <p className="mt-1.5 sm:mt-2 font-mono tabular-nums text-lg sm:text-2xl font-semibold tracking-tight text-slate-900 truncate">
          {formatBRL(summary.grossProfit)}
        </p>
        <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums truncate">
          Margem {formatPct(summary.grossMarginPct)} · CMV {formatBRL(summary.totalCogs)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-5 min-w-0">
        <p className="text-xs font-medium text-slate-500 truncate">Valor em Estoque</p>
        <p className="mt-1.5 sm:mt-2 font-mono tabular-nums text-lg sm:text-2xl font-semibold tracking-tight text-slate-900 truncate">
          {formatBRL(summary.inventoryCostValue)}
        </p>
        <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums truncate">
          {summary.totalUnitsInStock} un. ({summary.totalSkus} itens) · Venda{' '}
          {formatBRL(summary.inventoryRetailValue)}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-5 min-w-0">
        <p className="text-xs font-medium text-slate-500 truncate">Resultado Líquido</p>
        <p
          className={`mt-1.5 sm:mt-2 font-mono tabular-nums text-lg sm:text-2xl font-semibold tracking-tight truncate ${
            summary.totalInflows === 0 && summary.operatingExpenses === 0
              ? 'text-slate-900'
              : netPositive
              ? 'text-emerald-700'
              : 'text-red-700'
          }`}
        >
          {formatBRL(summary.netProfit)}
        </p>
        <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums truncate">
          Margem {formatPct(summary.netMarginPct)} · Desp. {formatBRL(summary.operatingExpenses)}
        </p>
      </div>
    </section>
  );
}

import {AlertTriangle} from 'lucide-react';
import React from 'react';
import type {
  GridGroupConfig,
  GridValidationIssue,
  GroupCalculationSummary,
} from '../../types/trading';
import {formatPercent, formatPrice, formatUsdt} from '../../utils/gridCalculator';
import {Switch} from '../common/Switch';

interface GridGroupConfigProps {
  group: GridGroupConfig;
  summary: GroupCalculationSummary;
  issues: GridValidationIssue[];
  anchorDescription: string;
  onChange: (next: GridGroupConfig) => void;
}

const GROUP_COLOR: Record<1 | 2 | 3, string> = {
  1: 'text-[#16C784]',
  2: 'text-[#F5A623]',
  3: 'text-sky-400',
};

export const GridGroupConfigCard: React.FC<GridGroupConfigProps> = ({
  group,
  summary,
  issues,
  anchorDescription,
  onChange,
}) => {
  const groupIssues = issues.filter((i) => i.groupId === group.id);
  const accentText = GROUP_COLOR[group.id];

  const updateField = <K extends keyof GridGroupConfig>(key: K, value: GridGroupConfig[K]) => {
    onChange({...group, [key]: value});
  };

  return (
    <section
      className={`rounded-2xl border p-4 transition-colors sm:p-5 ${
        group.enabled
          ? 'border-slate-200 bg-white dark:border-[#1E242D] dark:bg-[#13171D]'
          : 'border-dashed border-slate-300 bg-slate-50/70 dark:border-[#262D38] dark:bg-[#10141A]'
      }`}
    >
      {/* Encabezado del grupo */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className={`text-base font-bold ${accentText}`}>{group.label}</h3>
            <span className="text-xs font-medium text-slate-500 dark:text-[#8C96A5]">
              {group.enabled ? 'Activo' : 'En pausa'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C96A5]">
            {group.description} · {anchorDescription}
          </p>
        </div>

        <Switch
          checked={group.enabled}
          onChange={(enabled) => updateField('enabled', enabled)}
          label={`Activar o desactivar ${group.label}`}
          tone="buy"
        />
      </div>

      {/* Regla de negocio cuando el grupo está OFF */}
      {!group.enabled && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-600 dark:border-[#222933] dark:bg-[#141920] dark:text-[#98A2B3]">
          Al estar en OFF no se crean grillas nuevas de este grupo, pero las ventas existentes pueden completarse y reciclar su ciclo normal si corresponde.
        </div>
      )}

      {/* Inputs de configuración */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
            Cantidad de grillas
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={Number.isNaN(group.gridCount) ? '' : group.gridCount}
            onChange={(e) => updateField('gridCount', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
            className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-medium tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none focus:ring-1 focus:ring-[#F5A623] dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
            Compra / venta (%)
          </span>
          <div className="relative mt-1.5">
            <input
              type="number"
              inputMode="decimal"
              min={0.05}
              max={90}
              step={0.1}
              value={Number.isNaN(group.stepPercent) ? '' : group.stepPercent}
              onChange={(e) => updateField('stepPercent', Number(e.target.value))}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 pr-8 font-mono text-sm font-medium tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none focus:ring-1 focus:ring-[#F5A623] dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-400">
              %
            </span>
          </div>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
            Capital por grilla (USDT)
          </span>
          <div className="relative mt-1.5">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step={1}
              value={Number.isNaN(group.investmentPerGridUsdt) ? '' : group.investmentPerGridUsdt}
              onChange={(e) => updateField('investmentPerGridUsdt', Number(e.target.value))}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 pr-12 font-mono text-sm font-medium tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none focus:ring-1 focus:ring-[#F5A623] dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-slate-400">
              USDT
            </span>
          </div>
        </label>
      </div>

      {/* Resumen calculado del grupo */}
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3.5 dark:border-[#1E242D] sm:grid-cols-3">
        <div>
          <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Subtotal grupo</p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
            {formatUsdt(summary.totalCapitalUsdt)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Rango de compra</p>
          <p className="mt-0.5 font-mono text-xs font-medium tabular-nums text-slate-800 dark:text-[#CBD5E1]">
            {summary.gridCount > 0 && summary.highestBuyPrice > 0
              ? `${formatPrice(summary.highestBuyPrice)} → ${formatPrice(summary.lowestBuyPrice)}`
              : 'Sin niveles'}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Cobertura desde mercado</p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#EA3943]">
            {summary.gridCount > 0 ? formatPercent(summary.dropFromMarketPercent) : '—'}
          </p>
        </div>
      </div>

      {/* Validaciones */}
      {groupIssues.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {groupIssues.map((issue, idx) => (
            <div
              key={`${issue.field}-${idx}`}
              className={`flex items-start gap-2 rounded-lg px-3 py-2 text-xs ${
                issue.severity === 'error'
                  ? 'bg-[#EA3943]/12 text-[#EA3943]'
                  : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

import {AlertTriangle, ArrowLeft, RefreshCw, Save} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import type {BotConfig, GridGroupConfig, GridSpacingMode} from '../types/trading';
import {
  calculateChainedGrids,
  formatPercent,
  formatPrice,
  formatUsdt,
} from '../utils/gridCalculator';
import {GridGroupConfigCard} from '../components/grids/GridGroupConfig';
import {GridLadderChart} from '../components/grids/GridLadderChart';

interface GridConfigScreenProps {
  bot: BotConfig;
  maxGridsPerBot: number;
  minCapitalPerGridUsdt: number;
  refreshing: boolean;
  onBack: () => void;
  onRefreshPrice: (botId: string) => void;
  onSaveGrids: (
    botId: string,
    groups: [GridGroupConfig, GridGroupConfig, GridGroupConfig],
    spacingMode: GridSpacingMode,
    maxCapitalUsdt: number,
  ) => void;
}

export const GridConfigScreen: React.FC<GridConfigScreenProps> = ({
  bot,
  maxGridsPerBot,
  minCapitalPerGridUsdt,
  refreshing,
  onBack,
  onRefreshPrice,
  onSaveGrids,
}) => {
  const [draftGroups, setDraftGroups] = useState<[GridGroupConfig, GridGroupConfig, GridGroupConfig]>(
    () => [
      {...bot.groups[0]},
      {...bot.groups[1]},
      {...bot.groups[2]},
    ],
  );
  const [spacingMode, setSpacingMode] = useState<GridSpacingMode>(bot.spacingMode);
  const [maxCapitalUsdt, setMaxCapitalUsdt] = useState<number>(bot.maxCapitalUsdt);
  const [groupFilter, setGroupFilter] = useState<'all' | 1 | 2 | 3>('all');

  const calc = useMemo(
    () =>
      calculateChainedGrids({
        referencePrice: bot.currentPrice,
        groups: draftGroups,
        feePercent: bot.feePercent,
        spacingMode,
        maxGridsPerBot,
        minCapitalPerGridUsdt,
        maxCapitalUsdt,
      }),
    [bot.currentPrice, bot.feePercent, draftGroups, spacingMode, maxGridsPerBot, minCapitalPerGridUsdt, maxCapitalUsdt],
  );

  const visibleLevels = useMemo(() => {
    if (groupFilter === 'all') return calc.levels;
    return calc.levels.filter((l) => l.groupId === groupFilter);
  }, [calc.levels, groupFilter]);

  const globalIssues = calc.issues.filter((i) => !i.groupId);

  const updateGroup = (index: 0 | 1 | 2, next: GridGroupConfig) => {
    setDraftGroups((prev) => {
      const copy: [GridGroupConfig, GridGroupConfig, GridGroupConfig] = [
        prev[0],
        prev[1],
        prev[2],
      ];
      copy[index] = next;
      return copy;
    });
  };

  const handleSave = () => {
    if (!calc.isValid) return;
    onSaveGrids(bot.id, draftGroups, spacingMode, maxCapitalUsdt);
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#CBD5E1] dark:hover:bg-[#1A2029]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-[#F0F3F7] sm:text-2xl">
              Configuración de grillas · <span className="font-mono">{bot.symbol}</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
              3 grupos encadenados: Grupo 1 → Grupo 2 → Grupo 3 · Precio actual{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-[#F0F3F7]">
                {formatPrice(bot.currentPrice)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRefreshPrice(bot.id)}
            disabled={refreshing}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#F0F3F7]"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Actualizar precio</span>
          </button>

          <button
            type="button"
            disabled={!calc.isValid}
            onClick={handleSave}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F5A623] px-5 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>Guardar grillas</span>
          </button>
        </div>
      </div>

      {/* Resumen global del cálculo */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Grillas totales</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
            {calc.totalGrids}
            <span className="text-sm font-normal text-slate-400"> / {maxGridsPerBot}</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C96A5]">
            {calc.activeGrids} en grupos ON
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Capital requerido (ON)</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              maxCapitalUsdt > 0 && calc.activeCapitalUsdt > maxCapitalUsdt
                ? 'text-amber-500'
                : 'text-slate-900 dark:text-[#F0F3F7]'
            }`}
          >
            {formatUsdt(calc.activeCapitalUsdt)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C96A5]">
            Total (ON+OFF): {formatUsdt(calc.totalCapitalUsdt)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Precio mínimo cubierto</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
            {formatPrice(calc.lowestOverallPrice)}
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-[#EA3943]">
            {formatPercent(calc.maxDrawdownPercent)} desde actual
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <label className="block">
            <span className="text-xs text-slate-500 dark:text-[#8C96A5]">Tope capital bot (USDT)</span>
            <input
              type="number"
              inputMode="decimal"
              min={10}
              step={50}
              value={maxCapitalUsdt}
              onChange={(e) => setMaxCapitalUsdt(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-base font-semibold tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
          </label>
        </div>
      </div>

      {/* Selector de tipo de espaciado */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-[#F0F3F7]">
            Método de cálculo entre niveles
          </p>
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
            {spacingMode === 'compound'
              ? 'Compuesto (% sobre la grilla anterior, estándar en bots Bybit Spot).'
              : 'Aritmético (distancia fija en USDT calculada al inicio de cada grupo).'}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0E11]">
          <button
            type="button"
            onClick={() => setSpacingMode('compound')}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              spacingMode === 'compound'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
                : 'text-slate-600 dark:text-[#8C96A5]'
            }`}
          >
            % compuesto
          </button>
          <button
            type="button"
            onClick={() => setSpacingMode('arithmetic')}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
              spacingMode === 'arithmetic'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
                : 'text-slate-600 dark:text-[#8C96A5]'
            }`}
          >
            Aritmético
          </button>
        </div>
      </div>

      {/* Validaciones globales */}
      {globalIssues.length > 0 && (
        <div className="space-y-2">
          {globalIssues.map((issue, i) => (
            <div
              key={`${issue.field}-${i}`}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs font-medium ${
                issue.severity === 'error'
                  ? 'border-[#EA3943]/30 bg-[#EA3943]/10 text-[#EA3943]'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Los 3 grupos encadenados */}
      <div className="space-y-4">
        <GridGroupConfigCard
          group={draftGroups[0]}
          summary={calc.groups[0]}
          issues={calc.issues}
          anchorDescription={`Parte desde ${formatPrice(bot.currentPrice)}`}
          onChange={(next) => updateGroup(0, next)}
        />
        <GridGroupConfigCard
          group={draftGroups[1]}
          summary={calc.groups[1]}
          issues={calc.issues}
          anchorDescription={
            calc.groups[0].lowestBuyPrice > 0
              ? `Continúa desde ${formatPrice(calc.groups[0].lowestBuyPrice)}`
              : 'Continúa desde el final del Grupo 1'
          }
          onChange={(next) => updateGroup(1, next)}
        />
        <GridGroupConfigCard
          group={draftGroups[2]}
          summary={calc.groups[2]}
          issues={calc.issues}
          anchorDescription={
            calc.groups[1].lowestBuyPrice > 0
              ? `Continúa desde ${formatPrice(calc.groups[1].lowestBuyPrice)}`
              : 'Continúa desde el final del Grupo 2'
          }
          onChange={(next) => updateGroup(2, next)}
        />
      </div>

      {/* Gráfico visual de grillas */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D] sm:p-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
          Vista previa en gráfico
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C96A5]">
          Visualización instantánea de cómo se distribuyen los niveles de compra respecto al precio actual.
        </p>
        <div className="mt-3">
          <GridLadderChart
            priceHistory={bot.priceHistory}
            currentPrice={bot.currentPrice}
            levels={calc.levels}
            height={270}
          />
        </div>
      </section>

      {/* Tabla detallada de niveles calculados */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D] sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
              Escalera de precios calculada ({visibleLevels.length} niveles)
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
              Ganancia neta estimada restando comisión spot de {bot.feePercent}% por lado.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0E11]">
            {(['all', 1, 2, 3] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  groupFilter === g
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
                    : 'text-slate-600 dark:text-[#8C96A5]'
                }`}
              >
                {g === 'all' ? 'Todos' : `G${g}`}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-[#1E242D] dark:text-[#8C96A5]">
                <th className="py-2.5 pr-3 font-medium">Nivel</th>
                <th className="py-2.5 px-3 font-medium">Grupo</th>
                <th className="py-2.5 px-3 text-right font-medium">Precio compra</th>
                <th className="py-2.5 px-3 text-right font-medium">Precio venta</th>
                <th className="py-2.5 px-3 text-right font-medium">Distancia</th>
                <th className="py-2.5 px-3 text-right font-medium">USDT</th>
                <th className="py-2.5 pl-3 text-right font-medium">Gan. neta est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A2029]">
              {visibleLevels.slice(0, 80).map((lvl) => {
                const groupColor =
                  lvl.groupId === 1
                    ? 'text-[#16C784]'
                    : lvl.groupId === 2
                      ? 'text-[#F5A623]'
                      : 'text-sky-400';
                return (
                  <tr
                    key={lvl.globalIndex}
                    className={`hover:bg-slate-50 dark:hover:bg-[#171C24] ${
                      lvl.groupEnabled ? '' : 'opacity-50'
                    }`}
                  >
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500 dark:text-[#8C96A5]">
                      #{lvl.globalIndex}
                    </td>
                    <td className={`py-2.5 px-3 font-semibold ${groupColor}`}>
                      G{lvl.groupId} {!lvl.groupEnabled && '· OFF'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#16C784]">
                      {formatPrice(lvl.buyPrice)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#EA3943]">
                      {formatPrice(lvl.sellPrice)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-[#98A2B3]">
                      {formatPercent(lvl.distanceFromMarketPercent)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#F0F3F7]">
                      {formatUsdt(lvl.investmentUsdt)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-[#16C784]">
                      {formatUsdt(lvl.estimatedProfitUsdt, true)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visibleLevels.length > 80 && (
            <p className="mt-3 text-center text-xs text-slate-500 dark:text-[#8C96A5]">
              Mostrando los primeros 80 niveles de {visibleLevels.length}. Filtra por grupo para inspeccionar el resto.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};

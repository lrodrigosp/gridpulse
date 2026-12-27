import {
  ArrowLeft,
  KeyRound,
  ListOrdered,
  Power,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import React, {useMemo} from 'react';
import {EXCHANGES} from '../config/exchanges';
import type {BotConfig, GridGroupNumber, OpenOrder} from '../types/trading';
import {
  calculateChainedGrids,
  formatDateTime,
  formatPercent,
  formatPrice,
  formatUsdt,
} from '../utils/gridCalculator';
import {Switch} from '../components/common/Switch';
import {GridLadderChart} from '../components/grids/GridLadderChart';

interface BotDetailScreenProps {
  bot: BotConfig;
  orders: OpenOrder[];
  maxGridsPerBot: number;
  minCapitalPerGridUsdt: number;
  refreshing: boolean;
  onBack: () => void;
  onTogglePower: (bot: BotConfig) => void;
  onRefreshPrice: (botId: string) => void;
  onUpdateBot: (next: BotConfig) => void;
  onOpenGrids: (botId: string) => void;
  onOpenOrders: (botId: string) => void;
  onOpenApi: (botId: string) => void;
  onRequestCancelGroupBuys: (botId: string, groupId: GridGroupNumber) => void;
  onRequestCancelAllSells: (botId: string) => void;
  onRequestDeleteBot: (botId: string) => void;
}

export const BotDetailScreen: React.FC<BotDetailScreenProps> = ({
  bot,
  orders,
  maxGridsPerBot,
  minCapitalPerGridUsdt,
  refreshing,
  onBack,
  onTogglePower,
  onRefreshPrice,
  onUpdateBot,
  onOpenGrids,
  onOpenOrders,
  onOpenApi,
  onRequestCancelGroupBuys,
  onRequestCancelAllSells,
  onRequestDeleteBot,
}) => {
  const botOrders = useMemo(() => orders.filter((o) => o.botId === bot.id), [orders, bot.id]);
  const openBuys = botOrders.filter((o) => o.side === 'buy');
  const openSells = botOrders.filter((o) => o.side === 'sell');

  const calc = useMemo(
    () =>
      calculateChainedGrids({
        referencePrice: bot.currentPrice,
        groups: bot.groups,
        feePercent: bot.feePercent,
        spacingMode: bot.spacingMode,
        maxGridsPerBot,
        minCapitalPerGridUsdt,
        maxCapitalUsdt: bot.maxCapitalUsdt,
      }),
    [bot, maxGridsPerBot, minCapitalPerGridUsdt],
  );

  const isRunning = bot.status === 'on';
  const exchangeName = EXCHANGES[bot.exchange]?.name || bot.exchange;
  const priceUp = bot.change24hPercent >= 0;

  return (
    <div className="space-y-6">
      {/* Navegación superior */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver al inicio"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#CBD5E1] dark:hover:bg-[#1A2029]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-2xl font-bold text-slate-900 dark:text-[#F0F3F7]">
                {bot.symbol}
              </h1>
              <span
                className={`text-xs font-semibold ${
                  bot.status === 'on'
                    ? 'text-[#16C784]'
                    : bot.status === 'api_error'
                      ? 'text-[#EA3943]'
                      : bot.status === 'offline'
                        ? 'text-amber-500'
                        : 'text-slate-500 dark:text-[#8C96A5]'
                }`}
              >
                {bot.status === 'on'
                  ? 'ON'
                  : bot.status === 'api_error'
                    ? 'Error de API'
                    : bot.status === 'offline'
                      ? 'Sin conexión'
                      : 'OFF'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
              {exchangeName} · Spot Grid · Actualizado {formatDateTime(bot.lastPriceUpdate)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRefreshPrice(bot.id)}
            disabled={refreshing}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#F0F3F7] dark:hover:bg-[#1A2029]"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Precio en vivo</span>
          </button>
          <button
            type="button"
            onClick={() => onTogglePower(bot)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors ${
              isRunning
                ? 'bg-[#EA3943] text-white hover:bg-[#D12E37]'
                : 'bg-[#16C784] text-[#0B0E11] hover:bg-[#13B376]'
            }`}
          >
            <Power className="h-4 w-4" />
            <span>{isRunning ? 'Apagar bot' : 'Encender bot'}</span>
          </button>
        </div>
      </div>

      {/* KPIs del bot */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
            Precio ({bot.priceSource === 'live' ? 'en vivo' : 'demo'})
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
            {formatPrice(bot.currentPrice)}
          </p>
          <p
            className={`mt-0.5 font-mono text-xs tabular-nums ${
              priceUp ? 'text-[#16C784]' : 'text-[#EA3943]'
            }`}
          >
            {formatPercent(bot.change24hPercent, true)} (24h)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">USDT disponible</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
            {formatUsdt(bot.availableUsdt)}
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-[#8C96A5]">
            Límite: {formatUsdt(bot.maxCapitalUsdt)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Órdenes abiertas</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            <span className="text-[#16C784]">{openBuys.length}C</span>
            <span className="mx-1.5 text-slate-400 dark:text-[#566070]">/</span>
            <span className="text-[#EA3943]">{openSells.length}V</span>
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-[#8C96A5]">
            {calc.activeGrids} grillas activas
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Ganancia del día</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              bot.todayProfitUsdt >= 0 ? 'text-[#16C784]' : 'text-[#EA3943]'
            }`}
          >
            {formatUsdt(bot.todayProfitUsdt, true)}
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-[#8C96A5]">
            Cobertura: {formatPercent(calc.maxDrawdownPercent)}
          </p>
        </div>
      </div>

      {/* Gráfico precio + grillas */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
              Precio y proyección de grillas (G1 → G2 → G3)
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
              Verde: Grupo 1 · Ámbar: Grupo 2 · Azul: Grupo 3 (línea punteada amplia = grupo en OFF)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenGrids(bot.id)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#F5A623] px-3.5 text-xs font-semibold text-[#0B0E11] hover:bg-[#E09412]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Editar grillas</span>
          </button>
        </div>

        <GridLadderChart
          priceHistory={bot.priceHistory}
          currentPrice={bot.currentPrice}
          levels={calc.levels}
          height={290}
        />
      </section>

      {/* Control de operación: Trailing y límite de capital */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#16C784]" />
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
                  Trailing ascendente
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-[#8C96A5]">
                Desplaza el ancla hacia arriba cuando el precio supera el paso configurado.
              </p>
            </div>
            <Switch
              checked={bot.trailing.enabled}
              onChange={(enabled) =>
                onUpdateBot({...bot, trailing: {...bot.trailing, enabled}})
              }
              label="Activar o desactivar trailing ascendente"
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
                Paso del trailing (%)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={0.1}
                max={20}
                step={0.1}
                value={bot.trailing.stepPercent}
                onChange={(e) =>
                  onUpdateBot({
                    ...bot,
                    trailing: {
                      ...bot.trailing,
                      stepPercent: Math.max(0.1, Number(e.target.value) || 0.1),
                    },
                  })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
                Límite de capital (no usar más de X USDT)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={10}
                step={50}
                value={bot.maxCapitalUsdt}
                onChange={(e) =>
                  onUpdateBot({
                    ...bot,
                    maxCapitalUsdt: Math.max(10, Number(e.target.value) || 10),
                  })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
              />
            </label>
          </div>
        </section>

        {/* Acciones rápidas y cancelaciones */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
            Acciones rápidas
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#8C96A5]">
            Todas las cancelaciones masivas solicitan confirmación previa.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onOpenOrders(bot.id)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-[#262D38] dark:bg-[#1A2029] dark:text-[#F0F3F7] dark:hover:bg-[#232A35]"
            >
              <ListOrdered className="h-4 w-4" />
              <span>Ver órdenes ({botOrders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenApi(bot.id)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-[#262D38] dark:bg-[#1A2029] dark:text-[#F0F3F7] dark:hover:bg-[#232A35]"
            >
              <KeyRound className="h-4 w-4" />
              <span>API del bot</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {([1, 2, 3] as GridGroupNumber[]).map((gid) => {
              const count = openBuys.filter((o) => o.groupId === gid).length;
              return (
                <button
                  key={gid}
                  type="button"
                  disabled={count === 0}
                  onClick={() => onRequestCancelGroupBuys(bot.id, gid)}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-2 text-xs font-medium text-slate-700 hover:border-[#EA3943]/40 hover:text-[#EA3943] disabled:opacity-40 dark:border-[#262D38] dark:text-[#CBD5E1]"
                >
                  Cancel. C G{gid} ({count})
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={openSells.length === 0}
              onClick={() => onRequestCancelAllSells(bot.id)}
              className="min-h-[44px] flex-1 rounded-xl border border-[#EA3943]/35 bg-[#EA3943]/10 px-4 text-xs font-semibold text-[#EA3943] hover:bg-[#EA3943]/18 disabled:opacity-40"
            >
              Cancelar todas las ventas ({openSells.length})
            </button>
            <button
              type="button"
              onClick={() => onRequestDeleteBot(bot.id)}
              aria-label={`Eliminar bot ${bot.symbol}`}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-medium text-slate-600 hover:border-[#EA3943]/40 hover:text-[#EA3943] dark:border-[#262D38] dark:text-[#8C96A5]"
            >
              <Trash2 className="h-4 w-4" />
              <span>Eliminar</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

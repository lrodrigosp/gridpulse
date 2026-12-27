import {Plus, RefreshCw} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import type {AppMode, BotConfig, OpenOrder} from '../types/trading';
import {formatUsdt} from '../utils/gridCalculator';
import {BotCard} from '../components/bots/BotCard';
import {PWAInstallButton} from '../components/common/PWAInstallButton';

type BotFilter = 'all' | 'on' | 'off' | 'alert';

interface HomeScreenProps {
  bots: BotConfig[];
  orders: OpenOrder[];
  mode: AppMode;
  refreshingPrices: boolean;
  onRefreshPrices: () => void;
  onTogglePower: (bot: BotConfig) => void;
  onOpenDetail: (botId: string) => void;
  onOpenGrids: (botId: string) => void;
  onOpenAddBot: () => void;
  onOpenApi: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  bots,
  orders,
  mode,
  refreshingPrices,
  onRefreshPrices,
  onTogglePower,
  onOpenDetail,
  onOpenGrids,
  onOpenAddBot,
  onOpenApi,
}) => {
  const [filter, setFilter] = useState<BotFilter>('all');

  const stats = useMemo(() => {
    const totalAvailable = bots.reduce((sum, b) => sum + b.availableUsdt, 0);
    const todayProfit = bots.reduce((sum, b) => sum + b.todayProfitUsdt, 0);
    const activeCount = bots.filter((b) => b.status === 'on').length;
    const alertCount = bots.filter((b) => b.status === 'api_error' || b.status === 'offline').length;
    const openBuys = orders.filter((o) => o.side === 'buy').length;
    const openSells = orders.filter((o) => o.side === 'sell').length;
    return {totalAvailable, todayProfit, activeCount, alertCount, openBuys, openSells};
  }, [bots, orders]);

  const filteredBots = useMemo(() => {
    if (filter === 'on') return bots.filter((b) => b.status === 'on');
    if (filter === 'off') return bots.filter((b) => b.status === 'off');
    if (filter === 'alert') return bots.filter((b) => b.status === 'api_error' || b.status === 'offline');
    return bots;
  }, [bots, filter]);

  const filterOptions: Array<{id: BotFilter; label: string; count: number}> = [
    {id: 'all', label: 'Todos', count: bots.length},
    {id: 'on', label: 'ON', count: stats.activeCount},
    {id: 'off', label: 'OFF', count: bots.filter((b) => b.status === 'off').length},
    {id: 'alert', label: 'Alertas', count: stats.alertCount},
  ];

  return (
    <div className="space-y-6">
      {/* Encabezado de pantalla */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-[#8C96A5]">
            Modo {mode === 'demo' ? 'Demo simulado' : 'Real'} · Spot Grid Trading
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F0F3F7] sm:text-3xl">
            Panel de bots
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onRefreshPrices}
            disabled={refreshingPrices}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#F0F3F7] dark:hover:bg-[#1A2029] whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${refreshingPrices ? 'animate-spin' : ''}`} />
            <span>Actualizar precios</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddBot}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#F5A623] px-4 text-sm font-semibold text-[#0B0E11] transition-colors hover:bg-[#E09412] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo bot</span>
          </button>
        </div>
      </div>

      {/* Resumen global */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">USDT disponible</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7] sm:text-2xl">
            {formatUsdt(stats.totalAvailable)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Ganancia del día</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums sm:text-2xl ${
              stats.todayProfit >= 0 ? 'text-[#16C784]' : 'text-[#EA3943]'
            }`}
          >
            {formatUsdt(stats.todayProfit, true)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Órdenes abiertas</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums sm:text-2xl">
            <span className="text-[#16C784]">{stats.openBuys}C</span>
            <span className="mx-1.5 text-slate-400 dark:text-[#566070]">/</span>
            <span className="text-[#EA3943]">{stats.openSells}V</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Bots activos</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7] sm:text-2xl">
            {stats.activeCount}
            <span className="text-base font-normal text-slate-400 dark:text-[#6B7686]">
              {' '}
              / {bots.length}
            </span>
          </p>
        </div>
      </div>

      {/* Aviso si hay bots con error de API */}
      {stats.alertCount > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#EA3943]/30 bg-[#EA3943]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-[#EA3943]">
            Tienes <strong>{stats.alertCount}</strong>{' '}
            {stats.alertCount === 1 ? 'bot con alerta de API o conexión' : 'bots con alertas de API o conexión'}.
          </p>
          <button
            type="button"
            onClick={onOpenApi}
            className="min-h-[40px] rounded-xl bg-[#EA3943] px-4 text-xs font-semibold text-white hover:bg-[#D12E37] whitespace-nowrap shrink-0"
          >
            Revisar API y Exchange
          </button>
        </div>
      )}

      {/* Filtros */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-[#13171D]">
          {filterOptions.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#8C96A5] dark:hover:text-[#F0F3F7]'
                }`}
              >
                {opt.label} ({opt.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Grilla de tarjetas de bots */}
      {filteredBots.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-[#262D38] dark:bg-[#13171D]">
          <p className="text-sm font-medium text-slate-700 dark:text-[#CBD5E1]">
            No hay bots en esta vista.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#8C96A5]">
            Cambia el filtro o agrega un nuevo par Spot para empezar.
          </p>
          <button
            type="button"
            onClick={onOpenAddBot}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F5A623] px-4 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412]"
          >
            <Plus className="h-4 w-4" />
            <span>Agregar bot</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBots.map((bot) => {
            const botOrders = orders.filter((o) => o.botId === bot.id);
            const openBuys = botOrders.filter((o) => o.side === 'buy').length;
            const openSells = botOrders.filter((o) => o.side === 'sell').length;
            return (
              <BotCard
                key={bot.id}
                bot={bot}
                openBuys={openBuys}
                openSells={openSells}
                onTogglePower={onTogglePower}
                onOpenDetail={onOpenDetail}
                onOpenGrids={onOpenGrids}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

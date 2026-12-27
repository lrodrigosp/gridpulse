import {
  AlertCircle,
  ChevronRight,
  Power,
  SlidersHorizontal,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import React from 'react';
import {EXCHANGES} from '../../config/exchanges';
import type {BotConfig} from '../../types/trading';
import {formatPercent, formatPrice, formatUsdt} from '../../utils/gridCalculator';

interface BotCardProps {
  bot: BotConfig;
  openBuys: number;
  openSells: number;
  onTogglePower: (bot: BotConfig) => void;
  onOpenDetail: (botId: string) => void;
  onOpenGrids: (botId: string) => void;
}

export const BotCard: React.FC<BotCardProps> = ({
  bot,
  openBuys,
  openSells,
  onTogglePower,
  onOpenDetail,
  onOpenGrids,
}) => {
  const exchangeName = EXCHANGES[bot.exchange]?.name || bot.exchange;
  const activeGroupsCount = bot.groups.filter((g) => g.enabled).length;

  const statusMeta =
    bot.status === 'on'
      ? {label: 'ON', textClass: 'text-[#16C784]', dotClass: 'bg-[#16C784]'}
      : bot.status === 'api_error'
        ? {label: 'Error de API', textClass: 'text-[#EA3943]', dotClass: 'bg-[#EA3943]'}
        : bot.status === 'offline'
          ? {label: 'Sin conexión', textClass: 'text-amber-500', dotClass: 'bg-amber-500'}
          : {label: 'OFF', textClass: 'text-slate-500 dark:text-[#8C96A5]', dotClass: 'bg-slate-400 dark:bg-[#566070]'};

  const isRunning = bot.status === 'on';
  const priceUp = bot.change24hPercent >= 0;
  const profitPositive = bot.todayProfitUsdt >= 0;

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 dark:border-[#1E242D] dark:bg-[#13171D] dark:hover:border-[#2C3542] sm:p-5">
      {/* Cabecera: Par + estado explícito */}
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenDetail(bot.id)}
          className="group min-w-0 flex-1 text-left focus-visible:outline-none"
        >
          <div className="flex items-center gap-2">
            <h3 className="font-mono text-lg font-semibold tracking-tight text-slate-900 group-hover:text-[#F5A623] dark:text-[#F0F3F7]">
              {bot.symbol}
            </h3>
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.textClass}`}>
              <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} aria-hidden="true" />
              {statusMeta.label}
            </span>
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-[#8C96A5]">
            <span>{exchangeName}</span>
            <span aria-hidden="true">·</span>
            <span>{activeGroupsCount}/3 grupos</span>
            <span aria-hidden="true">·</span>
            <span className={bot.trailing.enabled ? 'font-medium text-[#16C784]' : ''}>
              Trailing {bot.trailing.enabled ? 'ON' : 'OFF'}
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenDetail(bot.id)}
          aria-label={`Ver detalle de ${bot.symbol}`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-[#1E242D] dark:hover:text-white"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Precio actual + variación */}
      <div className="mt-4 flex items-baseline justify-between gap-2 border-b border-slate-100 pb-4 dark:border-[#1E242D]">
        <div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-[#8C96A5]">
            Precio actual ({bot.priceSource === 'live' ? 'en vivo' : 'demo'})
          </p>
          <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
            {formatPrice(bot.currentPrice)}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 font-mono text-sm font-medium tabular-nums ${
            priceUp ? 'text-[#16C784]' : 'text-[#EA3943]'
          }`}
        >
          {priceUp && <TrendingUp className="h-3.5 w-3.5" />}
          {formatPercent(bot.change24hPercent, true)}
        </span>
      </div>

      {/* Métricas clave */}
      <div className="mt-4 grid grid-cols-3 gap-3 text-left">
        <div>
          <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">USDT libre</p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
            {formatUsdt(bot.availableUsdt)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Órdenes</p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
            <span className="text-[#16C784]">{openBuys}C</span>
            <span className="mx-1 text-slate-400 dark:text-[#566070]">/</span>
            <span className="text-[#EA3943]">{openSells}V</span>
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Hoy</p>
          <p
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              profitPositive ? 'text-[#16C784]' : 'text-[#EA3943]'
            }`}
          >
            {formatUsdt(bot.todayProfitUsdt, true)}
          </p>
        </div>
      </div>

      {/* Alerta contextual de error/desconexión */}
      {(bot.status === 'api_error' || bot.status === 'offline') && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#EA3943]/10 px-3 py-2 text-xs text-[#EA3943] dark:bg-[#EA3943]/15">
          {bot.status === 'api_error' ? (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <WifiOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span className="leading-snug">
            {bot.statusMessage || 'Revisa la conexión de la API antes de reactivar.'}
          </span>
        </div>
      )}

      {/* Acciones principales */}
      <div className="mt-4 flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => onTogglePower(bot)}
          className={`flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors active:scale-[0.98] ${
            isRunning
              ? 'bg-[#EA3943]/12 text-[#EA3943] hover:bg-[#EA3943]/20 dark:bg-[#EA3943]/15 dark:hover:bg-[#EA3943]/25'
              : 'bg-[#16C784] text-[#0B0E11] hover:bg-[#13B376]'
          }`}
        >
          <Power className="h-4 w-4 shrink-0" />
          <span>{isRunning ? 'Apagar bot' : 'Encender bot'}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenGrids(bot.id)}
          aria-label={`Configurar grillas de ${bot.symbol}`}
          className="flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-[#262D38] dark:bg-[#1A2029] dark:text-[#F0F3F7] dark:hover:bg-[#232A35]"
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0" />
          <span>Grillas</span>
        </button>
      </div>
    </article>
  );
};

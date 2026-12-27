import {RefreshCw, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import type {BotConfig, GridGroupNumber, OpenOrder} from '../types/trading';
import {formatDateTime, formatPrice, formatUsdt} from '../utils/gridCalculator';

interface OpenOrdersScreenProps {
  bots: BotConfig[];
  orders: OpenOrder[];
  initialBotFilter?: string;
  onRefresh: () => void;
  onCancelOrder: (orderId: string) => void;
  onRequestCancelGroupBuys: (botId: string, groupId: GridGroupNumber) => void;
  onRequestCancelAllSells: (botId: string) => void;
}

export const OpenOrdersScreen: React.FC<OpenOrdersScreenProps> = ({
  bots,
  orders,
  initialBotFilter = 'all',
  onRefresh,
  onCancelOrder,
  onRequestCancelGroupBuys,
  onRequestCancelAllSells,
}) => {
  const [botFilter, setBotFilter] = useState<string>(initialBotFilter);
  const [sideFilter, setSideFilter] = useState<'all' | 'buy' | 'sell'>('all');
  const [groupFilter, setGroupFilter] = useState<'all' | GridGroupNumber>('all');

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (botFilter !== 'all' && o.botId !== botFilter) return false;
      if (sideFilter !== 'all' && o.side !== sideFilter) return false;
      if (groupFilter !== 'all' && o.groupId !== groupFilter) return false;
      return true;
    });
  }, [orders, botFilter, sideFilter, groupFilter]);

  const buysCount = filtered.filter((o) => o.side === 'buy').length;
  const sellsCount = filtered.filter((o) => o.side === 'sell').length;
  const totalUsdt = filtered.reduce((acc, o) => acc + o.totalUsdt, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-[#8C96A5]">
            {buysCount} compras · {sellsCount} ventas · {formatUsdt(totalUsdt)} comprometidos
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F0F3F7] sm:text-3xl">
            Órdenes abiertas
          </h1>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#F0F3F7] whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={botFilter}
            onChange={(e) => setBotFilter(e.target.value)}
            aria-label="Filtrar por bot"
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-semibold text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
          >
            <option value="all">Todos los bots</option>
            {bots.map((b) => (
              <option key={b.id} value={b.id}>
                {b.symbol}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0E11]">
            {(['all', 'buy', 'sell'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSideFilter(s)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  sideFilter === s
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
                    : 'text-slate-600 dark:text-[#8C96A5]'
                }`}
              >
                {s === 'all' ? 'Todas' : s === 'buy' ? 'Compras' : 'Ventas'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0E11]">
            {(['all', 1, 2, 3] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                  groupFilter === g
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
                    : 'text-slate-600 dark:text-[#8C96A5]'
                }`}
              >
                {g === 'all' ? 'G1–3' : `G${g}`}
              </button>
            ))}
          </div>
        </div>

        {/* Acciones masivas cuando hay un bot específico seleccionado */}
        {botFilter !== 'all' && (
          <div className="flex flex-wrap items-center gap-2">
            {([1, 2, 3] as GridGroupNumber[]).map((gid) => (
              <button
                key={gid}
                type="button"
                onClick={() => onRequestCancelGroupBuys(botFilter, gid)}
                className="min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:border-[#EA3943]/40 hover:text-[#EA3943] dark:border-[#262D38] dark:text-[#CBD5E1]"
              >
                Cancel. C G{gid}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onRequestCancelAllSells(botFilter)}
              className="min-h-[38px] rounded-xl bg-[#EA3943]/12 px-3 text-xs font-semibold text-[#EA3943] hover:bg-[#EA3943]/20"
            >
              Cancelar ventas
            </button>
          </div>
        )}
      </div>

      {/* Lista de órdenes */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-[#262D38] dark:bg-[#13171D]">
          <p className="text-sm font-medium text-slate-700 dark:text-[#CBD5E1]">
            No hay órdenes abiertas con estos filtros.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#1E242D] dark:bg-[#13171D]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-[#1E242D] dark:text-[#8C96A5]">
                  <th className="py-3 pl-4 pr-3 font-medium">Par / ID</th>
                  <th className="py-3 px-3 font-medium">Tipo</th>
                  <th className="py-3 px-3 font-medium">Grupo</th>
                  <th className="py-3 px-3 text-right font-medium">Precio</th>
                  <th className="py-3 px-3 text-right font-medium">Cantidad</th>
                  <th className="py-3 px-3 text-right font-medium">Total USDT</th>
                  <th className="py-3 px-3 font-medium">Fecha</th>
                  <th className="py-3 pl-3 pr-4 text-right font-medium">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1A2029]">
                {filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-[#171C24]">
                    <td className="py-3 pl-4 pr-3">
                      <p className="font-mono font-semibold text-slate-900 dark:text-[#F0F3F7]">
                        {order.symbol}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">{order.id}</p>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`font-semibold ${
                          order.side === 'buy' ? 'text-[#16C784]' : 'text-[#EA3943]'
                        }`}
                      >
                        {order.side === 'buy' ? 'Compra' : 'Venta'}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-[#CBD5E1]">
                      G{order.groupId}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#F0F3F7]">
                      {formatPrice(order.price)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-[#98A2B3]">
                      {order.quantity >= 1
                        ? order.quantity.toFixed(2)
                        : order.quantity.toFixed(5)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#F0F3F7]">
                      {formatUsdt(order.totalUsdt)}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-[#8C96A5]">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="py-3 pl-3 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => onCancelOrder(order.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:border-[#EA3943]/40 hover:text-[#EA3943] dark:border-[#262D38] dark:text-[#98A2B3]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Cancelar</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

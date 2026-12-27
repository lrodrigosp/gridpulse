import {Clock, Download, Plus, Printer, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {ReportPeriod, TelegramConfig, TradeRecord} from '../types/trading';
import {formatDateTime, formatPrice, formatUsdt} from '../utils/gridCalculator';
import {escapeCsvCell} from '../utils/security';
import {Switch} from '../components/common/Switch';

interface ReportsScreenProps {
  trades: TradeRecord[];
  telegram: TelegramConfig;
  onUpdateTelegram: (next: TelegramConfig) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

const PERIOD_MS: Record<ReportPeriod, number> = {
  day: 24 * 3600_000,
  week: 7 * 24 * 3600_000,
  month: 30 * 24 * 3600_000,
  year: 365 * 24 * 3600_000,
};

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  day: 'Día',
  week: 'Semana',
  month: 'Mes',
  year: 'Año',
};

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  trades,
  telegram,
  onUpdateTelegram,
  onNotify,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('month');
  const [newTime, setNewTime] = useState('10:00');
  const [symbolQuery, setSymbolQuery] = useState('');

  const filteredTrades = useMemo(() => {
    const cutoff = Date.now() - PERIOD_MS[period];
    const query = symbolQuery.trim().toUpperCase();
    return trades.filter((t) => {
      const ts = new Date(t.executedAt).getTime();
      if (Number.isNaN(ts) || ts < cutoff) return false;
      if (query && !t.symbol.includes(query)) return false;
      return true;
    });
  }, [trades, period, symbolQuery]);

  const summary = useMemo(() => {
    let buys = 0;
    let sells = 0;
    let fees = 0;
    let netProfit = 0;
    for (const t of filteredTrades) {
      if (t.side === 'buy') buys += 1;
      else sells += 1;
      fees += t.feeUsdt;
      netProfit += t.netProfitUsdt;
    }
    return {buys, sells, fees, netProfit};
  }, [filteredTrades]);

  const chartData = useMemo(() => {
    const grouped = new Map<string, number>();
    for (const t of [...filteredTrades].reverse()) {
      const d = new Date(t.executedAt);
      const label =
        period === 'day'
          ? d.toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'})
          : d.toLocaleDateString('es-ES', {day: '2-digit', month: '2-digit'});
      grouped.set(label, Number(((grouped.get(label) || 0) + t.netProfitUsdt).toFixed(2)));
    }
    return Array.from(grouped.entries()).map(([label, profit]) => ({label, profit}));
  }, [filteredTrades, period]);

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Fecha',
      'Par',
      'Exchange',
      'Tipo',
      'Grupo',
      'Precio',
      'Cantidad',
      'Total USDT',
      'Comision USDT',
      'Ganancia Neta USDT',
    ];
    const rows = filteredTrades.map((t) =>
      [
        t.id,
        t.executedAt,
        t.symbol,
        t.exchange,
        t.side === 'buy' ? 'Compra' : 'Venta',
        `G${t.groupId}`,
        t.price,
        t.quantity,
        t.totalUsdt,
        t.feeUsdt.toFixed(4),
        t.netProfitUsdt.toFixed(4),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gridpulse-reporte-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify('success', 'CSV exportado', `${filteredTrades.length} operaciones descargadas.`);
  };

  const handleExportPdf = () => {
    window.print();
  };

  const handleAddScheduledTime = () => {
    if (!/^\d{2}:\d{2}$/.test(newTime)) return;
    if (telegram.scheduledReports.times.includes(newTime)) {
      onNotify('warning', 'Horario duplicado', `Ya tienes un reporte programado a las ${newTime}.`);
      return;
    }
    onUpdateTelegram({
      ...telegram,
      scheduledReports: {
        ...telegram.scheduledReports,
        times: [...telegram.scheduledReports.times, newTime].sort(),
      },
    });
    onNotify('success', 'Horario añadido', `Reporte diario programado a las ${newTime}.`);
  };

  const handleRemoveScheduledTime = (time: string) => {
    onUpdateTelegram({
      ...telegram,
      scheduledReports: {
        ...telegram.scheduledReports,
        times: telegram.scheduledReports.times.filter((t) => t !== time),
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-[#8C96A5]">
            Resumen neto restando comisiones estimadas
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F0F3F7] sm:text-3xl">
            Reportes e historial
          </h1>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#F0F3F7]"
          >
            <Download className="h-4 w-4" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#F5A623] px-4 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412]"
          >
            <Printer className="h-4 w-4" />
            <span>Exportar PDF</span>
          </button>
        </div>
      </div>

      {/* Selector de periodo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-[#13171D]">
          {(['day', 'week', 'month', 'year'] as ReportPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                period === p
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
                  : 'text-slate-600 dark:text-[#8C96A5]'
              }`}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="Buscar par (ej. BTCUSDT)"
          value={symbolQuery}
          onChange={(e) => setSymbolQuery(e.target.value)}
          className="no-print min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#F0F3F7] sm:w-56"
        />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Ganancia neta</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#16C784] sm:text-2xl">
            {formatUsdt(summary.netProfit, true)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Compras exitosas</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7] sm:text-2xl">
            {summary.buys}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Ventas exitosas</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7] sm:text-2xl">
            {summary.sells}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D]">
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">Comisiones est.</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#EA3943] sm:text-2xl">
            {formatUsdt(summary.fees)}
          </p>
        </div>
      </div>

      {/* Gráfico de ganancia */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D] sm:p-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
          Ganancia neta por fecha ({PERIOD_LABELS[period]})
        </h2>
        <div className="mt-4 h-[230px] w-full">
          {chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-[#8C96A5]">
              Sin operaciones registradas en este periodo.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{top: 8, right: 8, left: -12, bottom: 0}}>
                <XAxis
                  dataKey="label"
                  tick={{fill: '#8C96A5', fontSize: 11}}
                  axisLine={{stroke: '#262D38'}}
                  tickLine={false}
                />
                <YAxis
                  tick={{fill: '#8C96A5', fontSize: 11, fontFamily: 'JetBrains Mono'}}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#13171D',
                    borderColor: '#262D38',
                    borderRadius: 12,
                    fontSize: 12,
                    color: '#F0F3F7',
                  }}
                  formatter={(v: unknown) => [formatUsdt(Number(v), true), 'Ganancia neta']}
                />
                <Bar dataKey="profit" fill="#16C784" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Reportes programados Telegram */}
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#F5A623]" />
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
                Reportes programados a Telegram
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C96A5]">
              Horarios de referencia para el resumen diario (ej. 10:00 y 22:00) que sincronizará tu bot.
            </p>
          </div>
          <Switch
            checked={telegram.scheduledReports.enabled}
            onChange={(enabled) =>
              onUpdateTelegram({
                ...telegram,
                scheduledReports: {...telegram.scheduledReports, enabled},
              })
            }
            label="Activar reportes programados por Telegram"
            tone="accent"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {telegram.scheduledReports.times.map((t) => (
            <div
              key={t}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-semibold text-slate-900 dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            >
              <span>{t}</span>
              <button
                type="button"
                onClick={() => handleRemoveScheduledTime(t)}
                aria-label={`Quitar horario ${t}`}
                className="text-slate-400 hover:text-[#EA3943]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <div className="flex items-center gap-2">
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
            <button
              type="button"
              onClick={handleAddScheduledTime}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-[#232A35] dark:hover:bg-[#2E3745]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Añadir</span>
            </button>
          </div>
        </div>
      </section>

      {/* Historial */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#1E242D] dark:bg-[#13171D]">
        <div className="border-b border-slate-100 px-4 py-3.5 dark:border-[#1E242D] sm:px-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
            Historial de operaciones ({filteredTrades.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-[#1E242D] dark:text-[#8C96A5]">
                <th className="py-3 pl-4 pr-3 font-medium">Fecha y hora</th>
                <th className="py-3 px-3 font-medium">Par</th>
                <th className="py-3 px-3 font-medium">Tipo</th>
                <th className="py-3 px-3 font-medium">Grupo</th>
                <th className="py-3 px-3 text-right font-medium">Precio</th>
                <th className="py-3 px-3 text-right font-medium">Total USDT</th>
                <th className="py-3 px-3 text-right font-medium">Comisión</th>
                <th className="py-3 pl-3 pr-4 text-right font-medium">Gan. neta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A2029]">
              {filteredTrades.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-[#171C24]">
                  <td className="py-2.5 pl-4 pr-3 font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#8C96A5]">
                    {formatDateTime(t.executedAt)}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 dark:text-[#F0F3F7]">
                    {t.symbol}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-semibold ${
                      t.side === 'buy' ? 'text-[#16C784]' : 'text-[#EA3943]'
                    }`}
                  >
                    {t.side === 'buy' ? 'Compra' : 'Venta'}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-[#CBD5E1]">
                    G{t.groupId}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#F0F3F7]">
                    {formatPrice(t.price)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-[#F0F3F7]">
                    {formatUsdt(t.totalUsdt)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-[#8C96A5]">
                    {formatUsdt(t.feeUsdt)}
                  </td>
                  <td
                    className={`py-2.5 pl-3 pr-4 text-right font-mono tabular-nums font-semibold ${
                      t.netProfitUsdt > 0
                        ? 'text-[#16C784]'
                        : 'text-slate-400 dark:text-[#566070]'
                    }`}
                  >
                    {t.side === 'sell' ? formatUsdt(t.netProfitUsdt, true) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

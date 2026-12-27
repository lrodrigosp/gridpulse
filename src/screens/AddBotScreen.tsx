import {ArrowLeft, Loader2, Plus, Search} from 'lucide-react';
import React, {useState} from 'react';
import {EXCHANGE_LIST, POPULAR_PAIRS} from '../config/exchanges';
import type {BotConfig, ExchangeId, GridGroupConfig} from '../types/trading';

type PresetId = 'conservador' | 'balanceado' | 'agresivo';

interface AddBotScreenProps {
  existingSymbols: string[];
  defaultExchange: ExchangeId;
  defaultFeePercent: number;
  onBack: () => void;
  onCreateBot: (bot: BotConfig) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

const PRESETS: Record<PresetId, {name: string; desc: string; groups: [GridGroupConfig, GridGroupConfig, GridGroupConfig]}> = {
  conservador: {
    name: 'Conservador',
    desc: 'Pasos amplios y menor exposición cerca del precio.',
    groups: [
      {id: 1, label: 'Grupo 1', description: 'Rango cercano al precio actual', enabled: true, gridCount: 8, stepPercent: 1.0, investmentPerGridUsdt: 25},
      {id: 2, label: 'Grupo 2', description: 'Soporte intermedio encadenado', enabled: true, gridCount: 8, stepPercent: 1.6, investmentPerGridUsdt: 35},
      {id: 3, label: 'Grupo 3', description: 'Zona profunda de acumulación', enabled: true, gridCount: 6, stepPercent: 2.5, investmentPerGridUsdt: 50},
    ],
  },
  balanceado: {
    name: 'Balanceado',
    desc: 'Equilibrio entre frecuencia de ciclos y cobertura.',
    groups: [
      {id: 1, label: 'Grupo 1', description: 'Rango cercano al precio actual', enabled: true, gridCount: 10, stepPercent: 0.7, investmentPerGridUsdt: 30},
      {id: 2, label: 'Grupo 2', description: 'Soporte intermedio encadenado', enabled: true, gridCount: 10, stepPercent: 1.2, investmentPerGridUsdt: 45},
      {id: 3, label: 'Grupo 3', description: 'Zona profunda de acumulación', enabled: true, gridCount: 8, stepPercent: 1.8, investmentPerGridUsdt: 60},
    ],
  },
  agresivo: {
    name: 'Agresivo',
    desc: 'Grillas más densas para mercados laterales activos.',
    groups: [
      {id: 1, label: 'Grupo 1', description: 'Rango cercano al precio actual', enabled: true, gridCount: 15, stepPercent: 0.5, investmentPerGridUsdt: 35},
      {id: 2, label: 'Grupo 2', description: 'Soporte intermedio encadenado', enabled: true, gridCount: 12, stepPercent: 0.9, investmentPerGridUsdt: 50},
      {id: 3, label: 'Grupo 3', description: 'Zona profunda de acumulación', enabled: true, gridCount: 10, stepPercent: 1.4, investmentPerGridUsdt: 75},
    ],
  },
};

export const AddBotScreen: React.FC<AddBotScreenProps> = ({
  existingSymbols,
  defaultExchange,
  defaultFeePercent,
  onBack,
  onCreateBot,
  onNotify,
}) => {
  const [symbol, setSymbol] = useState('');
  const [exchange, setExchange] = useState<ExchangeId>(defaultExchange);
  const [referencePrice, setReferencePrice] = useState('');
  const [availableUsdt, setAvailableUsdt] = useState('500');
  const [maxCapitalUsdt, setMaxCapitalUsdt] = useState('1200');
  const [preset, setPreset] = useState<PresetId>('balanceado');
  const [loadingPrice, setLoadingPrice] = useState(false);

  const fetchLivePrice = async (pairToFetch?: string) => {
    const clean = (pairToFetch || symbol).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      onNotify('warning', 'Par inválido', 'Escribe un símbolo válido, por ejemplo SOLUSDT.');
      return;
    }
    setLoadingPrice(true);
    try {
      const res = await fetch(
        `/api/market/ticker?exchange=${encodeURIComponent(exchange)}&symbol=${encodeURIComponent(clean)}`,
      );
      const data = (await res.json()) as {ok?: boolean; price?: number; error?: string};
      if (data.ok && data.price) {
        setSymbol(clean);
        setReferencePrice(String(data.price));
        onNotify('success', 'Precio obtenido', `${clean}: ${data.price} USDT (${exchange.toUpperCase()})`);
      } else {
        onNotify('warning', 'Precio no disponible', data.error || 'Puedes ingresar el precio manualmente.');
      }
    } catch {
      onNotify('warning', 'Sin conexión', 'Ingresa el precio de referencia manualmente.');
    } finally {
      setLoadingPrice(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSymbol = symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const price = Number(referencePrice);
    const usdt = Math.max(0, Number(availableUsdt) || 0);
    const cap = Math.max(10, Number(maxCapitalUsdt) || 500);

    if (cleanSymbol.length < 5) {
      onNotify('error', 'Símbolo requerido', 'Usa el formato estándar como SOLUSDT o XRPUSDT.');
      return;
    }
    if (existingSymbols.includes(cleanSymbol)) {
      onNotify('warning', 'Par duplicado', `Ya tienes un bot configurado para ${cleanSymbol}.`);
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      onNotify('error', 'Precio inválido', 'Consulta el precio en vivo o ingresa un valor mayor a 0.');
      return;
    }

    const baseAsset = cleanSymbol.endsWith('USDT') ? cleanSymbol.slice(0, -4) : cleanSymbol.slice(0, -3);
    const quoteAsset = cleanSymbol.endsWith('USDT') ? 'USDT' : cleanSymbol.slice(-3);
    const nowIso = new Date().toISOString();

    const priceHistory = Array.from({length: 18}, (_, i) => ({
      time: new Date(Date.now() - (17 - i) * 3600_000).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      price: Number((price * (1 + Math.sin(i * 0.6) * 0.006)).toPrecision(7)),
    }));
    priceHistory[priceHistory.length - 1].price = price;

    const chosen = PRESETS[preset];
    const newBot: BotConfig = {
      id: `bot-${cleanSymbol.toLowerCase()}-${Date.now()}`,
      symbol: cleanSymbol,
      baseAsset,
      quoteAsset,
      exchange,
      status: 'off',
      currentPrice: price,
      change24hPercent: 0,
      priceSource: 'demo',
      lastPriceUpdate: nowIso,
      availableUsdt: usdt,
      maxCapitalUsdt: cap,
      feePercent: defaultFeePercent,
      spacingMode: 'compound',
      trailing: {enabled: false, stepPercent: 0.8, anchorPrice: price},
      groups: [
        {...chosen.groups[0]},
        {...chosen.groups[1]},
        {...chosen.groups[2]},
      ],
      useSharedApi: true,
      openBuysCount: 0,
      openSellsCount: 0,
      todayProfitUsdt: 0,
      priceHistory,
      createdAt: nowIso,
    };

    onCreateBot(newBot);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#CBD5E1]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-[#F0F3F7]">
            Agregar nuevo bot
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
            Añade cualquier par Spot y ajusta los 3 grupos encadenados después.
          </p>
        </div>
      </div>

      {/* Pares rápidos */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
        <p className="text-xs font-medium text-slate-500 dark:text-[#8C96A5]">
          Selección rápida de pares populares
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {POPULAR_PAIRS.map((p) => {
            const exists = existingSymbols.includes(p.symbol);
            return (
              <button
                key={p.symbol}
                type="button"
                disabled={exists}
                onClick={() => {
                  setSymbol(p.symbol);
                  setReferencePrice(String(p.demoPrice));
                }}
                className={`min-h-[40px] rounded-xl border px-3 font-mono text-xs font-semibold transition-colors ${
                  exists
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-[#222933] dark:bg-[#0E1217] dark:text-[#566070]'
                    : symbol === p.symbol
                      ? 'border-[#F5A623] bg-[#F5A623]/15 text-[#F5A623]'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#F5A623]/60 dark:border-[#262D38] dark:bg-[#1A2029] dark:text-[#CBD5E1]'
                }`}
              >
                {p.symbol}
                {exists ? ' (activo)' : ''}
              </button>
            );
          })}
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
              Par Spot (símbolo)
            </span>
            <input
              type="text"
              placeholder="Ej. SOLUSDT"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm uppercase text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
              Exchange
            </span>
            <select
              value={exchange}
              onChange={(e) => setExchange(e.target.value as ExchangeId)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            >
              {EXCHANGE_LIST.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
              Precio de referencia (USDT)
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="Ej. 184.60"
              value={referencePrice}
              onChange={(e) => setReferencePrice(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
          </label>

          <button
            type="button"
            disabled={loadingPrice}
            onClick={() => fetchLivePrice()}
            className="mt-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-[#262D38] dark:bg-[#1A2029] dark:text-[#F0F3F7]"
          >
            {loadingPrice ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            <span>Consultar precio</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
              USDT disponible inicial
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={availableUsdt}
              onChange={(e) => setAvailableUsdt(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
              Límite total de capital (USDT)
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={10}
              value={maxCapitalUsdt}
              onChange={(e) => setMaxCapitalUsdt(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
          </label>
        </div>

        <div>
          <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
            Perfil inicial de los 3 grupos de grillas
          </span>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(Object.keys(PRESETS) as PresetId[]).map((pid) => {
              const p = PRESETS[pid];
              const active = preset === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setPreset(pid)}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#F5A623] bg-[#F5A623]/10'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-[#262D38] dark:bg-[#0E1217]'
                  }`}
                >
                  <p className={`text-sm font-semibold ${active ? 'text-[#F5A623]' : 'text-slate-900 dark:text-[#F0F3F7]'}`}>
                    {p.name}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-slate-500 dark:text-[#8C96A5]">
                    {p.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#F5A623] px-5 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412]"
        >
          <Plus className="h-4 w-4" />
          <span>Crear bot Spot</span>
        </button>
      </form>
    </div>
  );
};

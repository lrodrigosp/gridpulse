import type {AppSettings, BotConfig, OpenOrder, PersistedState, TradeRecord} from '../types/trading';
import {calculateChainedGrids} from '../utils/gridCalculator';

function buildPriceHistory(basePrice: number, seed: number, points = 24): Array<{time: string; price: number}> {
  const out: Array<{time: string; price: number}> = [];
  const now = Date.now();
  let p = basePrice * (1 - 0.014 + ((seed % 7) - 3) * 0.002);
  for (let i = points - 1; i >= 0; i--) {
    const wave = Math.sin((i + seed) * 0.55) * 0.006 + Math.cos((i * 1.3 + seed)) * 0.003;
    p = basePrice * (1 + wave - (i / points) * 0.004);
    if (i === 0) p = basePrice;
    const d = new Date(now - i * 3600_000);
    out.push({
      time: d.toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'}),
      price: Number(p.toPrecision(7)),
    });
  }
  return out;
}

function createInitialBots(): BotConfig[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'bot-btcusdt',
      symbol: 'BTCUSDT',
      baseAsset: 'BTC',
      quoteAsset: 'USDT',
      exchange: 'bybit',
      status: 'on',
      currentPrice: 95420.5,
      change24hPercent: 2.14,
      priceSource: 'demo',
      lastPriceUpdate: nowIso,
      availableUsdt: 1420.85,
      maxCapitalUsdt: 3000,
      feePercent: 0.1,
      spacingMode: 'compound',
      trailing: {enabled: true, stepPercent: 0.5, anchorPrice: 95420.5},
      groups: [
        {id: 1, label: 'Grupo 1', description: 'Rango cercano al precio actual', enabled: true, gridCount: 10, stepPercent: 0.7, investmentPerGridUsdt: 50},
        {id: 2, label: 'Grupo 2', description: 'Soporte intermedio encadenado', enabled: true, gridCount: 10, stepPercent: 1.1, investmentPerGridUsdt: 75},
        {id: 3, label: 'Grupo 3', description: 'Zona profunda de acumulación', enabled: true, gridCount: 8, stepPercent: 1.6, investmentPerGridUsdt: 100},
      ],
      useSharedApi: true,
      openBuysCount: 10,
      openSellsCount: 4,
      todayProfitUsdt: 18.42,
      priceHistory: buildPriceHistory(95420.5, 1),
      createdAt: '2026-10-12T10:00:00.000Z',
    },
    {
      id: 'bot-ethusdt',
      symbol: 'ETHUSDT',
      baseAsset: 'ETH',
      quoteAsset: 'USDT',
      exchange: 'bybit',
      status: 'on',
      currentPrice: 3328.4,
      change24hPercent: 1.62,
      priceSource: 'demo',
      lastPriceUpdate: nowIso,
      availableUsdt: 910.2,
      maxCapitalUsdt: 2000,
      feePercent: 0.1,
      spacingMode: 'compound',
      trailing: {enabled: true, stepPercent: 0.6, anchorPrice: 3328.4},
      groups: [
        {id: 1, label: 'Grupo 1', description: 'Rango cercano al precio actual', enabled: true, gridCount: 12, stepPercent: 0.8, investmentPerGridUsdt: 35},
        {id: 2, label: 'Grupo 2', description: 'Soporte intermedio encadenado', enabled: true, gridCount: 8, stepPercent: 1.2, investmentPerGridUsdt: 55},
        {id: 3, label: 'Grupo 3', description: 'Zona profunda de acumulación', enabled: false, gridCount: 8, stepPercent: 1.8, investmentPerGridUsdt: 80},
      ],
      useSharedApi: true,
      openBuysCount: 8,
      openSellsCount: 5,
      todayProfitUsdt: 12.15,
      priceHistory: buildPriceHistory(3328.4, 3),
      createdAt: '2026-10-18T14:20:00.000Z',
    },
    {
      id: 'bot-mntusdt',
      symbol: 'MNTUSDT',
      baseAsset: 'MNT',
      quoteAsset: 'USDT',
      exchange: 'bybit',
      status: 'on',
      currentPrice: 1.1845,
      change24hPercent: 4.38,
      priceSource: 'demo',
      lastPriceUpdate: nowIso,
      availableUsdt: 540.0,
      maxCapitalUsdt: 1000,
      feePercent: 0.1,
      spacingMode: 'compound',
      trailing: {enabled: false, stepPercent: 0.8, anchorPrice: 1.1845},
      groups: [
        {id: 1, label: 'Grupo 1', description: 'Rango cercano al precio actual', enabled: true, gridCount: 8, stepPercent: 0.9, investmentPerGridUsdt: 25},
        {id: 2, label: 'Grupo 2', description: 'Soporte intermedio encadenado', enabled: true, gridCount: 8, stepPercent: 1.3, investmentPerGridUsdt: 35},
        {id: 3, label: 'Grupo 3', description: 'Zona profunda de acumulación', enabled: true, gridCount: 6, stepPercent: 2.0, investmentPerGridUsdt: 50},
      ],
      useSharedApi: true,
      openBuysCount: 6,
      openSellsCount: 3,
      todayProfitUsdt: 7.86,
      priceHistory: buildPriceHistory(1.1845, 5),
      createdAt: '2026-11-02T09:10:00.000Z',
    },
    {
      id: 'bot-thetausdt',
      symbol: 'THETAUSDT',
      baseAsset: 'THETA',
      quoteAsset: 'USDT',
      exchange: 'bybit',
      status: 'off',
      currentPrice: 2.142,
      change24hPercent: -1.45,
      priceSource: 'demo',
      lastPriceUpdate: nowIso,
      availableUsdt: 380.4,
      maxCapitalUsdt: 800,
      feePercent: 0.1,
      spacingMode: 'compound',
      trailing: {enabled: false, stepPercent: 1.0, anchorPrice: 2.142},
      groups: [
        {id: 1, label: 'Grupo 1', description: 'Rango cercano al precio actual', enabled: true, gridCount: 8, stepPercent: 1.0, investmentPerGridUsdt: 20},
        {id: 2, label: 'Grupo 2', description: 'Soporte intermedio encadenado', enabled: true, gridCount: 8, stepPercent: 1.5, investmentPerGridUsdt: 30},
        {id: 3, label: 'Grupo 3', description: 'Zona profunda de acumulación', enabled: false, gridCount: 6, stepPercent: 2.2, investmentPerGridUsdt: 40},
      ],
      useSharedApi: true,
      openBuysCount: 0,
      openSellsCount: 2,
      todayProfitUsdt: 1.12,
      priceHistory: buildPriceHistory(2.142, 8),
      createdAt: '2026-11-15T16:40:00.000Z',
    },
    {
      id: 'bot-shibusdt',
      symbol: 'SHIBUSDT',
      baseAsset: 'SHIB',
      quoteAsset: 'USDT',
      exchange: 'bybit',
      status: 'api_error',
      statusMessage: 'Clave API sin permisos Spot o firma rechazada en la última consulta.',
      currentPrice: 0.00002184,
      change24hPercent: -0.68,
      priceSource: 'demo',
      lastPriceUpdate: nowIso,
      availableUsdt: 245.6,
      maxCapitalUsdt: 600,
      feePercent: 0.1,
      spacingMode: 'compound',
      trailing: {enabled: false, stepPercent: 1.2, anchorPrice: 0.00002184},
      groups: [
        {id: 1, label: 'Grupo 1', description: 'Rango cercano al precio actual', enabled: true, gridCount: 10, stepPercent: 1.2, investmentPerGridUsdt: 15},
        {id: 2, label: 'Grupo 2', description: 'Soporte intermedio encadenado', enabled: true, gridCount: 8, stepPercent: 1.8, investmentPerGridUsdt: 25},
        {id: 3, label: 'Grupo 3', description: 'Zona profunda de acumulación', enabled: true, gridCount: 6, stepPercent: 2.5, investmentPerGridUsdt: 35},
      ],
      useSharedApi: false,
      customApi: {
        exchange: 'bybit',
        keyLast4: '9K4M',
        secretLast4: 'X2P8',
        status: 'expired',
        lastMessage: 'Clave API caducada o con IP no autorizada (simulación demo).',
        lastCheckedAt: nowIso,
      },
      openBuysCount: 3,
      openSellsCount: 1,
      todayProfitUsdt: 0,
      priceHistory: buildPriceHistory(0.00002184, 11),
      createdAt: '2026-11-28T11:05:00.000Z',
    },
  ];
}

function createInitialOrders(bots: BotConfig[]): OpenOrder[] {
  const orders: OpenOrder[] = [];
  const now = Date.now();
  let seq = 1001;

  for (const bot of bots) {
    const calc = calculateChainedGrids({
      referencePrice: bot.currentPrice,
      groups: bot.groups,
      feePercent: bot.feePercent,
      spacingMode: bot.spacingMode,
      maxGridsPerBot: 200,
      minCapitalPerGridUsdt: 5,
      maxCapitalUsdt: bot.maxCapitalUsdt,
    });

    const activeLevels = calc.levels.filter((l) => l.groupEnabled);
    const buysToAdd = Math.min(bot.openBuysCount, activeLevels.length);
    for (let i = 0; i < buysToAdd; i++) {
      const lvl = activeLevels[i];
      orders.push({
        id: `ORD-${seq++}`,
        botId: bot.id,
        symbol: bot.symbol,
        exchange: bot.exchange,
        side: 'buy',
        groupId: lvl.groupId,
        price: lvl.buyPrice,
        quantity: lvl.estimatedQty,
        totalUsdt: lvl.investmentUsdt,
        createdAt: new Date(now - (i + 1) * 19 * 60_000).toISOString(),
      });
    }

    for (let i = 0; i < bot.openSellsCount; i++) {
      const group = bot.groups[i % 2] || bot.groups[0];
      const sellPrice = bot.currentPrice * (1 + (group.stepPercent * (i + 1)) / 100);
      const totalUsdt = group.investmentPerGridUsdt * (1 + group.stepPercent / 100);
      orders.push({
        id: `ORD-${seq++}`,
        botId: bot.id,
        symbol: bot.symbol,
        exchange: bot.exchange,
        side: 'sell',
        groupId: group.id,
        price: sellPrice,
        quantity: totalUsdt / sellPrice,
        totalUsdt,
        createdAt: new Date(now - (i + 2) * 34 * 60_000).toISOString(),
      });
    }
  }

  return orders;
}

function createInitialTrades(bots: BotConfig[]): TradeRecord[] {
  const trades: TradeRecord[] = [];
  const now = Date.now();
  const offsetsHours = [
    1, 2.5, 4, 6.2, 9, 13, 18, 28, 36, 52, 74, 96, 128, 155, 220, 310, 440, 590, 740, 1020, 1480, 2100, 3200, 4600,
  ];
  let seq = 5001;

  offsetsHours.forEach((h, idx) => {
    const bot = bots[idx % bots.length];
    const side = idx % 2 === 0 ? 'sell' : 'buy';
    const groupId = ((idx % 3) + 1) as 1 | 2 | 3;
    const grp = bot.groups[groupId - 1];
    const variance = 1 + ((idx % 5) - 2) * 0.008;
    const price = bot.currentPrice * variance;
    const totalUsdt = grp.investmentPerGridUsdt;
    const feeUsdt = totalUsdt * (bot.feePercent / 100);
    const netProfitUsdt =
      side === 'sell'
        ? Math.max(0.08, totalUsdt * (grp.stepPercent / 100) - feeUsdt * 2)
        : 0;

    trades.push({
      id: `TRD-${seq++}`,
      botId: bot.id,
      symbol: bot.symbol,
      exchange: bot.exchange,
      side,
      groupId,
      price,
      quantity: totalUsdt / price,
      totalUsdt,
      feeUsdt,
      netProfitUsdt: Number(netProfitUsdt.toFixed(4)),
      executedAt: new Date(now - h * 3600_000).toISOString(),
    });
  });

  return trades.sort((a, b) => new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime());
}

export function createDefaultSettings(): AppSettings {
  return {
    theme: 'dark',
    mode: 'demo',
    language: 'es',
    maxGridsPerBot: 200,
    minCapitalPerGridUsdt: 5,
    defaultFeePercent: 0.1,
    useSharedApiByDefault: true,
    sharedApi: {
      exchange: 'bybit',
      keyLast4: '7F2A',
      secretLast4: 'Q9L4',
      status: 'connected',
      lastMessage: 'Perfil de demostración activo. Configura tus credenciales reales cuando quieras probar conexión.',
      lastCheckedAt: new Date().toISOString(),
      detectedBalanceUsdt: 3497.05,
    },
    telegram: {
      enabled: true,
      hasToken: false,
      botTokenLast4: '',
      chatId: '',
      alerts: {
        sellFilled: true,
        buyFilled: true,
        apiError: true,
        botOffline: true,
      },
      scheduledReports: {
        enabled: true,
        times: ['10:00', '22:00'],
      },
    },
    pin: {
      enabled: false,
      requireOnAppOpen: false,
      requireOnApiSection: true,
    },
    autoSyncBridge: true,
  };
}

export function createInitialState(): PersistedState {
  const bots = createInitialBots();
  const orders = createInitialOrders(bots);
  const trades = createInitialTrades(bots);
  return {
    version: 1,
    bots,
    orders,
    trades,
    settings: createDefaultSettings(),
  };
}

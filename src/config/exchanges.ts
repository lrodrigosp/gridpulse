import type {ExchangeId, ExchangeMeta} from '../types/trading';

/**
 * Registro extensible de exchanges soportados con sus endpoints reales oficiales.
 * Para añadir un nuevo exchange solo agrega una entrada aquí y su conector en server.ts.
 */
export const EXCHANGES: Record<ExchangeId, ExchangeMeta> = {
  bybit: {
    id: 'bybit',
    name: 'Bybit',
    tickerEndpoint: 'GET /v5/market/tickers?category=spot&symbol=BTCUSDT',
    accountEndpoint: 'GET /v5/account/wallet-balance?accountType=UNIFIED',
    defaultFeePercent: 0.1,
    supportsDirectServerTest: true,
    notes: 'Firma HMAC-SHA256 con X-BAPI-API-KEY, X-BAPI-TIMESTAMP, X-BAPI-SIGN y X-BAPI-RECV-WINDOW.',
  },
  binance: {
    id: 'binance',
    name: 'Binance',
    tickerEndpoint: 'GET /api/v3/ticker/24hr?symbol=BTCUSDT',
    accountEndpoint: 'GET /api/v3/account',
    defaultFeePercent: 0.1,
    supportsDirectServerTest: true,
    notes: 'Firma HMAC-SHA256 con cabecera X-MBX-APIKEY y parámetro timestamp/signature.',
  },
  kucoin: {
    id: 'kucoin',
    name: 'KuCoin',
    tickerEndpoint: 'GET /api/v1/market/stats?symbol=BTC-USDT',
    accountEndpoint: 'GET /api/v1/accounts',
    defaultFeePercent: 0.1,
    supportsDirectServerTest: false,
    notes: 'En producción requiere passphrase adicional en tu script Python de Termux.',
  },
  okx: {
    id: 'okx',
    name: 'OKX',
    tickerEndpoint: 'GET /api/v5/market/ticker?instId=BTC-USDT',
    accountEndpoint: 'GET /api/v5/account/balance',
    defaultFeePercent: 0.1,
    supportsDirectServerTest: false,
    notes: 'En producción requiere passphrase adicional en tu script Python de Termux.',
  },
  gateio: {
    id: 'gateio',
    name: 'Gate.io',
    tickerEndpoint: 'GET /api/v4/spot/tickers?currency_pair=BTC_USDT',
    accountEndpoint: 'GET /api/v4/spot/accounts',
    defaultFeePercent: 0.2,
    supportsDirectServerTest: false,
    notes: 'Usa formato de par con guion bajo (ej. BTC_USDT) y firma HMAC-SHA512.',
  },
};

export const EXCHANGE_LIST: ExchangeMeta[] = Object.values(EXCHANGES);

export const POPULAR_PAIRS: Array<{symbol: string; base: string; quote: string; demoPrice: number}> = [
  {symbol: 'SOLUSDT', base: 'SOL', quote: 'USDT', demoPrice: 184.6},
  {symbol: 'XRPUSDT', base: 'XRP', quote: 'USDT', demoPrice: 2.385},
  {symbol: 'DOGEUSDT', base: 'DOGE', quote: 'USDT', demoPrice: 0.342},
  {symbol: 'ADAUSDT', base: 'ADA', quote: 'USDT', demoPrice: 0.914},
  {symbol: 'AVAXUSDT', base: 'AVAX', quote: 'USDT', demoPrice: 38.4},
  {symbol: 'LINKUSDT', base: 'LINK', quote: 'USDT', demoPrice: 22.85},
  {symbol: 'SUIUSDT', base: 'SUI', quote: 'USDT', demoPrice: 4.18},
  {symbol: 'PEPEUSDT', base: 'PEPE', quote: 'USDT', demoPrice: 0.0000189},
];

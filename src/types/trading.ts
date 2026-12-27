export type ExchangeId = 'bybit' | 'binance' | 'kucoin' | 'okx' | 'gateio';

export type BotStatus = 'on' | 'off' | 'api_error' | 'offline';

export type ApiConnectionStatus = 'connected' | 'error' | 'expired' | 'untested';

export type OrderSide = 'buy' | 'sell';

export type GridGroupNumber = 1 | 2 | 3;

export type GridSpacingMode = 'compound' | 'arithmetic';

export type ReportPeriod = 'day' | 'week' | 'month' | 'year';

export type AppMode = 'demo' | 'real';

export type AppRoute =
  | 'home'
  | 'bot-detail'
  | 'bot-grids'
  | 'api'
  | 'orders'
  | 'reports'
  | 'settings'
  | 'add-bot';

export interface GridGroupConfig {
  id: GridGroupNumber;
  label: string;
  description: string;
  enabled: boolean;
  /** Cantidad de grillas dentro de este grupo */
  gridCount: number;
  /** Porcentaje de paso compra/venta (ej. 0.7 = 0.7%) */
  stepPercent: number;
  /** Inversión en USDT por cada grilla */
  investmentPerGridUsdt: number;
}

export interface CalculatedGridLevel {
  globalIndex: number;
  groupIndex: number;
  groupId: GridGroupNumber;
  groupEnabled: boolean;
  buyPrice: number;
  sellPrice: number;
  investmentUsdt: number;
  estimatedQty: number;
  stepPercent: number;
  distanceFromMarketPercent: number;
  estimatedProfitUsdt: number;
}

export interface GroupCalculationSummary {
  groupId: GridGroupNumber;
  enabled: boolean;
  gridCount: number;
  stepPercent: number;
  investmentPerGridUsdt: number;
  totalCapitalUsdt: number;
  highestBuyPrice: number;
  lowestBuyPrice: number;
  highestSellPrice: number;
  dropFromMarketPercent: number;
}

export interface GridValidationIssue {
  groupId?: GridGroupNumber;
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface GridCalculationResult {
  levels: CalculatedGridLevel[];
  groups: [GroupCalculationSummary, GroupCalculationSummary, GroupCalculationSummary];
  totalGrids: number;
  activeGrids: number;
  totalCapitalUsdt: number;
  activeCapitalUsdt: number;
  lowestOverallPrice: number;
  maxDrawdownPercent: number;
  issues: GridValidationIssue[];
  isValid: boolean;
}

export interface TrailingConfig {
  enabled: boolean;
  /** Paso porcentual de subida para desplazar la grilla hacia arriba */
  stepPercent: number;
  /** Precio ancla actual del trailing */
  anchorPrice?: number;
}

export interface MaskedApiProfile {
  exchange: ExchangeId;
  /** Últimos 4 caracteres de la API Key */
  keyLast4: string;
  /** Últimos 4 caracteres del API Secret (el secret completo nunca se persiste) */
  secretLast4: string;
  status: ApiConnectionStatus;
  lastMessage: string;
  lastCheckedAt?: string;
  detectedBalanceUsdt?: number;
}

export interface BotConfig {
  id: string;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  exchange: ExchangeId;
  status: BotStatus;
  statusMessage?: string;
  currentPrice: number;
  change24hPercent: number;
  priceSource: 'demo' | 'live';
  lastPriceUpdate: string;
  availableUsdt: number;
  /** Límite máximo de capital total asignado a este bot */
  maxCapitalUsdt: number;
  /** Comisión spot estimada por lado en % (ej. 0.1 = 0.1%) */
  feePercent: number;
  /** Modo de cálculo entre niveles */
  spacingMode: GridSpacingMode;
  trailing: TrailingConfig;
  groups: [GridGroupConfig, GridGroupConfig, GridGroupConfig];
  /** Si true, usa la configuración API compartida global */
  useSharedApi: boolean;
  /** API independiente (solo metadatos enmascarados) */
  customApi?: MaskedApiProfile;
  openBuysCount: number;
  openSellsCount: number;
  todayProfitUsdt: number;
  /** Serie reciente de precios para el gráfico de detalle */
  priceHistory: Array<{time: string; price: number}>;
  createdAt: string;
}

export interface OpenOrder {
  id: string;
  botId: string;
  symbol: string;
  exchange: ExchangeId;
  side: OrderSide;
  groupId: GridGroupNumber;
  price: number;
  quantity: number;
  totalUsdt: number;
  createdAt: string;
}

export interface TradeRecord {
  id: string;
  botId: string;
  symbol: string;
  exchange: ExchangeId;
  side: OrderSide;
  groupId: GridGroupNumber;
  price: number;
  quantity: number;
  totalUsdt: number;
  feeUsdt: number;
  /** Ganancia neta realizada (solo aplica en ventas completadas) */
  netProfitUsdt: number;
  executedAt: string;
}

export interface TelegramConfig {
  enabled: boolean;
  /** Token almacenado localmente solo si el usuario decide configurarlo (no se expone en logs ni respaldos) */
  botTokenLast4: string;
  hasToken: boolean;
  chatId: string;
  alerts: {
    sellFilled: boolean;
    buyFilled: boolean;
    apiError: boolean;
    botOffline: boolean;
  };
  scheduledReports: {
    enabled: boolean;
    times: string[]; // ej. ['10:00', '22:00']
  };
  lastTestAt?: string;
  lastTestOk?: boolean;
}

export interface SecurityPinConfig {
  enabled: boolean;
  requireOnAppOpen: boolean;
  requireOnApiSection: boolean;
  salt?: string;
  hash?: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  mode: AppMode;
  language: 'es';
  maxGridsPerBot: number;
  minCapitalPerGridUsdt: number;
  defaultFeePercent: number;
  sharedApi: MaskedApiProfile;
  useSharedApiByDefault: boolean;
  telegram: TelegramConfig;
  pin: SecurityPinConfig;
  autoSyncBridge?: boolean;
}

export interface ExchangeMeta {
  id: ExchangeId;
  name: string;
  tickerEndpoint: string;
  accountEndpoint: string;
  defaultFeePercent: number;
  supportsDirectServerTest: boolean;
  notes: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface PersistedState {
  version: number;
  bots: BotConfig[];
  orders: OpenOrder[];
  trades: TradeRecord[];
  settings: AppSettings;
}

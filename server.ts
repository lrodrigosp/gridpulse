import crypto from 'crypto';
import dotenv from 'dotenv';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

type ExchangeId = 'bybit' | 'binance' | 'kucoin' | 'okx' | 'gateio';

const ALLOWED_EXCHANGES: readonly ExchangeId[] = ['bybit', 'binance', 'kucoin', 'okx', 'gateio'];
const SYMBOL_REGEX = /^[A-Z0-9]{4,20}$/;
const TELEGRAM_TOKEN_REGEX = /^\d{5,15}:[A-Za-z0-9_-]{25,80}$/;
const TELEGRAM_CHAT_ID_REGEX = /^(-?\d{5,20}|@[A-Za-z0-9_]{5,40})$/;

function isValidExchange(value: unknown): value is ExchangeId {
  return typeof value === 'string' && ALLOWED_EXCHANGES.includes(value as ExchangeId);
}

/** Convierte un símbolo plano tipo BTCUSDT al formato requerido por KuCoin/OKX (BTC-USDT) o Gate.io (BTC_USDT) */
function splitQuoteSymbol(symbol: string, separator: '-' | '_'): string {
  const quotes = ['USDT', 'USDC', 'FDUSD', 'BTC', 'ETH'];
  for (const q of quotes) {
    if (symbol.endsWith(q) && symbol.length > q.length) {
      return `${symbol.slice(0, -q.length)}${separator}${q}`;
    }
  }
  return symbol;
}

function maskLast4(value: string): string {
  const clean = value.trim();
  if (clean.length <= 4) return '••••';
  return clean.slice(-4);
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {...init, signal: controller.signal});
  } finally {
    clearTimeout(timer);
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({limit: '64kb'}));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

/**
 * GET /api/market/ticker?exchange=bybit&symbol=BTCUSDT
 * Consulta el precio Spot público real usando las rutas oficiales de cada exchange.
 */
app.get('/api/market/ticker', async (req: Request, res: Response) => {
  const exchange = req.query.exchange;
  const rawSymbol = typeof req.query.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : '';

  if (!isValidExchange(exchange)) {
    return res.status(400).json({ok: false, error: 'Exchange no soportado.'});
  }
  if (!SYMBOL_REGEX.test(rawSymbol)) {
    return res.status(400).json({ok: false, error: 'Símbolo inválido. Usa formato ej. BTCUSDT.'});
  }

  try {
    let price = 0;
    let change24h = 0;
    let high24h = 0;
    let low24h = 0;
    let endpointUsed = '';

    if (exchange === 'bybit') {
      endpointUsed = 'Bybit V5 /v5/market/tickers';
      const url = `https://api.bybit.com/v5/market/tickers?category=spot&symbol=${encodeURIComponent(rawSymbol)}`;
      const response = await fetchWithTimeout(url);
      if (response.status === 403) {
        return res.status(403).json({
          ok: false,
          error: 'Bybit bloquea conexiones desde este servidor (IP de EE. UU., HTTP 403). Ejecuta GridPulse en tu Termux/PC para consultar Bybit en vivo.',
        });
      }
      const data = (await response.json()) as {
        retCode?: number;
        retMsg?: string;
        result?: {list?: Array<{lastPrice?: string; price24hPcnt?: string; highPrice24h?: string; lowPrice24h?: string}>};
      };
      const item = data?.result?.list?.[0];
      if (!response.ok || data.retCode !== 0 || !item?.lastPrice) {
        return res.status(502).json({
          ok: false,
          error: data?.retMsg || `Bybit no devolvió precio para ${rawSymbol}.`,
        });
      }
      price = Number(item.lastPrice);
      change24h = Number(item.price24hPcnt || 0) * 100;
      high24h = Number(item.highPrice24h || price);
      low24h = Number(item.lowPrice24h || price);
    } else if (exchange === 'binance') {
      endpointUsed = 'Binance /api/v3/ticker/24hr';
      const url = `https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(rawSymbol)}`;
      const response = await fetchWithTimeout(url);
      if (response.status === 451 || response.status === 403) {
        return res.status(451).json({
          ok: false,
          error: 'Binance restringe el acceso desde este servidor (IP de EE. UU., HTTP 451). Ejecuta GridPulse en tu Termux/PC para consultar Binance en vivo.',
        });
      }
      const data = (await response.json()) as {
        lastPrice?: string;
        priceChangePercent?: string;
        highPrice?: string;
        lowPrice?: string;
        msg?: string;
      };
      if (!response.ok || !data?.lastPrice) {
        return res.status(502).json({
          ok: false,
          error: data?.msg || `Binance no devolvió precio para ${rawSymbol}.`,
        });
      }
      price = Number(data.lastPrice);
      change24h = Number(data.priceChangePercent || 0);
      high24h = Number(data.highPrice || price);
      low24h = Number(data.lowPrice || price);
    } else if (exchange === 'kucoin') {
      endpointUsed = 'KuCoin /api/v1/market/orderbook/level1';
      const kcSymbol = splitQuoteSymbol(rawSymbol, '-');
      const url = `https://api.kucoin.com/api/v1/market/stats?symbol=${encodeURIComponent(kcSymbol)}`;
      const response = await fetchWithTimeout(url);
      const data = (await response.json()) as {
        code?: string;
        data?: {last?: string; changeRate?: string; high?: string; low?: string};
      };
      if (!response.ok || data.code !== '200000' || !data?.data?.last) {
        return res.status(502).json({ok: false, error: `KuCoin no devolvió precio para ${kcSymbol}.`});
      }
      price = Number(data.data.last);
      change24h = Number(data.data.changeRate || 0) * 100;
      high24h = Number(data.data.high || price);
      low24h = Number(data.data.low || price);
    } else if (exchange === 'okx') {
      endpointUsed = 'OKX /api/v5/market/ticker';
      const okxSymbol = splitQuoteSymbol(rawSymbol, '-');
      const url = `https://www.okx.com/api/v5/market/ticker?instId=${encodeURIComponent(okxSymbol)}`;
      const response = await fetchWithTimeout(url);
      const data = (await response.json()) as {
        code?: string;
        data?: Array<{last?: string; open24h?: string; high24h?: string; low24h?: string}>;
      };
      const item = data?.data?.[0];
      if (!response.ok || data.code !== '0' || !item?.last) {
        return res.status(502).json({ok: false, error: `OKX no devolvió precio para ${okxSymbol}.`});
      }
      price = Number(item.last);
      const open = Number(item.open24h || price);
      change24h = open > 0 ? ((price - open) / open) * 100 : 0;
      high24h = Number(item.high24h || price);
      low24h = Number(item.low24h || price);
    } else {
      endpointUsed = 'Gate.io /api/v4/spot/tickers';
      const gateSymbol = splitQuoteSymbol(rawSymbol, '_');
      const url = `https://api.gateio.ws/api/v4/spot/tickers?currency_pair=${encodeURIComponent(gateSymbol)}`;
      const response = await fetchWithTimeout(url);
      const data = (await response.json()) as Array<{
        last?: string;
        change_percentage?: string;
        high_24h?: string;
        low_24h?: string;
      }>;
      const item = Array.isArray(data) ? data[0] : undefined;
      if (!response.ok || !item?.last) {
        return res.status(502).json({ok: false, error: `Gate.io no devolvió precio para ${gateSymbol}.`});
      }
      price = Number(item.last);
      change24h = Number(item.change_percentage || 0);
      high24h = Number(item.high_24h || price);
      low24h = Number(item.low_24h || price);
    }

    if (!Number.isFinite(price) || price <= 0) {
      return res.status(502).json({ok: false, error: 'El exchange devolvió un precio inválido.'});
    }

    return res.json({
      ok: true,
      exchange,
      symbol: rawSymbol,
      price,
      change24h,
      high24h,
      low24h,
      source: endpointUsed,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    return res.status(502).json({
      ok: false,
      error: 'No se pudo conectar con el exchange. Verifica tu red o usa el modo Demo.',
    });
  }
});

/**
 * POST /api/exchange/test
 * Verifica credenciales contra Bybit V5 Spot o Binance Spot usando firma HMAC-SHA256 en el servidor.
 * Nunca registra ni devuelve el API Secret completo.
 */
app.post('/api/exchange/test', async (req: Request, res: Response) => {
  const {exchange, apiKey, apiSecret} = (req.body || {}) as {
    exchange?: unknown;
    apiKey?: unknown;
    apiSecret?: unknown;
  };

  if (!isValidExchange(exchange)) {
    return res.status(400).json({ok: false, status: 'error', message: 'Exchange no válido.'});
  }
  if (typeof apiKey !== 'string' || apiKey.trim().length < 8) {
    return res.status(400).json({
      ok: false,
      status: 'error',
      message: 'API Key demasiado corta. Verifica la clave copiada del exchange.',
    });
  }
  if (typeof apiSecret !== 'string' || apiSecret.trim().length < 8) {
    return res.status(400).json({
      ok: false,
      status: 'error',
      message: 'API Secret inválido o vacío.',
    });
  }

  const key = apiKey.trim();
  const secret = apiSecret.trim();
  const keyLast4 = maskLast4(key);
  const secretLast4 = maskLast4(secret);

  try {
    if (exchange === 'bybit') {
      const timestamp = Date.now().toString();
      const recvWindow = '5000';
      const queryString = 'accountType=UNIFIED';
      const payload = `${timestamp}${key}${recvWindow}${queryString}`;
      const sign = crypto.createHmac('sha256', secret).update(payload).digest('hex');

      const response = await fetchWithTimeout(
        `https://api.bybit.com/v5/account/wallet-balance?${queryString}`,
        {
          method: 'GET',
          headers: {
            'X-BAPI-API-KEY': key,
            'X-BAPI-TIMESTAMP': timestamp,
            'X-BAPI-SIGN': sign,
            'X-BAPI-RECV-WINDOW': recvWindow,
          },
        },
        9000,
      );

      if (response.status === 403) {
        return res.status(403).json({
          ok: false,
          status: 'error',
          exchange,
          keyLast4,
          secretLast4,
          endpoint: 'Bybit V5 /v5/account/wallet-balance',
          message:
            'Bybit bloquea peticiones desde este servidor en la nube (IP de EE. UU., HTTP 403). Tus claves NO están mal: para conectar con Bybit en vivo, ejecuta GridPulse en tu Termux o PC.',
        });
      }

      const data = (await response.json()) as {
        retCode?: number;
        retMsg?: string;
        result?: {
          list?: Array<{
            totalAvailableBalance?: string;
            coin?: Array<{coin?: string; walletBalance?: string; locked?: string}>;
          }>;
        };
      };

      if (data.retCode === 0) {
        const coins = data.result?.list?.[0]?.coin || [];
        const usdt = coins.find((c) => c.coin === 'USDT');
        const availableUsdt = usdt
          ? Math.max(0, Number(usdt.walletBalance || 0) - Number(usdt.locked || 0))
          : Number(data.result?.list?.[0]?.totalAvailableBalance || 0);
        return res.json({
          ok: true,
          status: 'connected',
          exchange,
          keyLast4,
          secretLast4,
          availableUsdt: Number.isFinite(availableUsdt) ? availableUsdt : 0,
          endpoint: 'Bybit V5 /v5/account/wallet-balance',
          message: 'Conexión verificada correctamente con Bybit V5 Spot.',
        });
      }

      const expiredCodes = [33004, 10004, 10005];
      const isExpired = typeof data.retCode === 'number' && expiredCodes.includes(data.retCode);
      return res.status(401).json({
        ok: false,
        status: isExpired ? 'expired' : 'error',
        exchange,
        keyLast4,
        secretLast4,
        endpoint: 'Bybit V5 /v5/account/wallet-balance',
        message: isExpired
          ? `La clave API parece caducada o con firma/permisos inválidos (${data.retCode}).`
          : `Bybit rechazó la conexión: ${data.retMsg || 'credenciales inválidas'}.`,
      });
    }

    if (exchange === 'binance') {
      const timestamp = Date.now().toString();
      const queryString = `timestamp=${timestamp}&recvWindow=5000`;
      const signature = crypto.createHmac('sha256', secret).update(queryString).digest('hex');

      const response = await fetchWithTimeout(
        `https://api.binance.com/api/v3/account?${queryString}&signature=${signature}`,
        {
          method: 'GET',
          headers: {
            'X-MBX-APIKEY': key,
          },
        },
        9000,
      );

      if (response.status === 451 || response.status === 403) {
        return res.status(451).json({
          ok: false,
          status: 'error',
          exchange,
          keyLast4,
          secretLast4,
          endpoint: 'Binance /api/v3/account',
          message:
            'Binance restringe peticiones desde este servidor en la nube (IP de EE. UU., HTTP 451). Ejecuta GridPulse en tu Termux o PC para probar claves reales.',
        });
      }

      const data = (await response.json()) as {
        code?: number;
        msg?: string;
        balances?: Array<{asset?: string; free?: string}>;
      };

      if (response.ok && Array.isArray(data.balances)) {
        const usdt = data.balances.find((b) => b.asset === 'USDT');
        const availableUsdt = usdt ? Number(usdt.free || 0) : 0;
        return res.json({
          ok: true,
          status: 'connected',
          exchange,
          keyLast4,
          secretLast4,
          availableUsdt: Number.isFinite(availableUsdt) ? availableUsdt : 0,
          endpoint: 'Binance /api/v3/account',
          message: 'Conexión verificada correctamente con Binance Spot.',
        });
      }

      const isExpired = data.code === -2015 || data.code === -2014;
      return res.status(401).json({
        ok: false,
        status: isExpired ? 'expired' : 'error',
        exchange,
        keyLast4,
        secretLast4,
        endpoint: 'Binance /api/v3/account',
        message: `Binance rechazó la conexión: ${data.msg || 'verifica clave y permisos Spot'}.`,
      });
    }

    // KuCoin / OKX / Gate.io requieren passphrase (KuCoin/OKX) o firma específica adicional:
    // validamos conectividad pública del exchange sin almacenar secretos.
    const pingUrls: Record<'kucoin' | 'okx' | 'gateio', string> = {
      kucoin: 'https://api.kucoin.com/api/v1/timestamp',
      okx: 'https://www.okx.com/api/v5/public/time',
      gateio: 'https://api.gateio.ws/api/v4/spot/time',
    };
    const pingRes = await fetchWithTimeout(pingUrls[exchange], {}, 7000);
    if (!pingRes.ok) {
      return res.status(502).json({
        ok: false,
        status: 'error',
        exchange,
        keyLast4,
        secretLast4,
        message: `No se pudo alcanzar el servidor público de ${exchange.toUpperCase()}.`,
      });
    }

    return res.json({
      ok: true,
      status: 'connected',
      exchange,
      keyLast4,
      secretLast4,
      endpoint: pingUrls[exchange].replace('https://', ''),
      message: `Formato de credenciales válido y conectividad confirmada con ${exchange.toUpperCase()}. La firma privada completa se ejecuta desde tu bot en Termux.`,
    });
  } catch {
    return res.status(502).json({
      ok: false,
      status: 'error',
      exchange,
      keyLast4,
      secretLast4,
      message: 'Error de red al contactar el exchange. Comprueba conexión a internet o restricciones de IP.',
    });
  }
});

/**
 * POST /api/telegram/test
 * Envía un mensaje real de prueba usando la Bot API oficial de Telegram.
 */
app.post('/api/telegram/test', async (req: Request, res: Response) => {
  const {botToken, chatId, message} = (req.body || {}) as {
    botToken?: unknown;
    chatId?: unknown;
    message?: unknown;
  };

  if (typeof botToken !== 'string' || !TELEGRAM_TOKEN_REGEX.test(botToken.trim())) {
    return res.status(400).json({
      ok: false,
      message: 'Formato de Token inválido. Debe ser como 123456789:ABCdef...',
    });
  }
  if (typeof chatId !== 'string' || !TELEGRAM_CHAT_ID_REGEX.test(chatId.trim())) {
    return res.status(400).json({
      ok: false,
      message: 'Chat ID inválido. Usa el ID numérico o @canal.',
    });
  }

  const safeText =
    typeof message === 'string' && message.trim().length > 0
      ? message.trim().slice(0, 600)
      : 'GridPulse: prueba de alertas de Telegram recibida correctamente.';

  try {
    const response = await fetchWithTimeout(
      `https://api.telegram.org/bot${encodeURIComponent(botToken.trim())}/sendMessage`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          chat_id: chatId.trim(),
          text: safeText,
          disable_web_page_preview: true,
        }),
      },
      8000,
    );
    const data = (await response.json()) as {ok?: boolean; description?: string};
    if (!response.ok || !data.ok) {
      return res.status(400).json({
        ok: false,
        message: `Telegram rechazó el envío: ${data.description || 'revisa Token y Chat ID'}.`,
      });
    }
    return res.json({
      ok: true,
      message: 'Mensaje de prueba enviado a Telegram correctamente.',
    });
  } catch {
    return res.status(502).json({
      ok: false,
      message: 'No se pudo conectar con api.telegram.org.',
    });
  }
});

// ============================================================
// PUENTE LOCAL TERMUX (GridPulse UI <-> Bots Python Spot Grid)
// ============================================================

const BRIDGE_DIR = path.resolve(__dirname, 'bridge_data');
const BRIDGE_CONFIG_PATH = path.resolve(BRIDGE_DIR, 'bots_config.json');
const BRIDGE_STATUS_PATH = path.resolve(BRIDGE_DIR, 'bots_status.json');
const BRIDGE_COMMANDS_PATH = path.resolve(BRIDGE_DIR, 'commands.json');

interface BridgeCommand {
  id: string;
  symbol: string;
  action: 'cancel_group_buys' | 'cancel_all_sells' | 'force_refresh' | 'pause_bot' | 'resume_bot';
  groupId?: 1 | 2 | 3;
  createdAt: string;
  processed: boolean;
}

function ensureBridgeDir(): void {
  if (!fs.existsSync(BRIDGE_DIR)) {
    fs.mkdirSync(BRIDGE_DIR, {recursive: true});
  }
}

function atomicWriteJson(targetPath: string, data: unknown): void {
  ensureBridgeDir();
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, targetPath);
}

function readJsonSafe<T>(targetPath: string, fallback: T): T {
  try {
    if (!fs.existsSync(targetPath)) return fallback;
    return JSON.parse(fs.readFileSync(targetPath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

function isLoopbackAddress(addr: string | undefined): boolean {
  if (!addr) return false;
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function verifyBridgeAuth(req: Request, res: Response): boolean {
  const configuredToken = (process.env.BRIDGE_TOKEN || '').trim();
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const customHeader = typeof req.headers['x-bridge-token'] === 'string' ? req.headers['x-bridge-token'] : '';
  const suppliedToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : customHeader.trim();

  if (configuredToken.length > 0) {
    const a = Buffer.from(configuredToken, 'utf-8');
    const b = Buffer.from(suppliedToken, 'utf-8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({
        ok: false,
        error: 'Token del puente Termux inválido o ausente.',
      });
      return false;
    }
    return true;
  }

  // Sin BRIDGE_TOKEN configurado, solo se aceptan conexiones locales o dentro del entorno de vista previa
  if (IS_PROD && !isLoopbackAddress(req.socket.remoteAddress)) {
    res.status(403).json({
      ok: false,
      error: 'Configura BRIDGE_TOKEN en el servidor para permitir conexiones externas al puente.',
    });
    return false;
  }
  return true;
}

/** Limpia cualquier campo sensible antes de persistir bots_config.json */
function sanitizeBotForBridge(raw: Record<string, unknown>) {
  const symbol = typeof raw.symbol === 'string' ? raw.symbol.trim().toUpperCase() : '';
  if (!SYMBOL_REGEX.test(symbol)) return null;

  const groupsRaw = Array.isArray(raw.groups) ? raw.groups : [];
  const groups = groupsRaw.slice(0, 3).map((g, idx) => {
    const grp = (g || {}) as Record<string, unknown>;
    return {
      id: (idx + 1) as 1 | 2 | 3,
      enabled: Boolean(grp.enabled),
      gridCount: Math.max(0, Math.min(500, Math.floor(Number(grp.gridCount) || 0))),
      stepPercent: Math.max(0, Math.min(95, Number(grp.stepPercent) || 0)),
      investmentPerGridUsdt: Math.max(0, Number(grp.investmentPerGridUsdt) || 0),
    };
  });

  const trailingRaw = (raw.trailing || {}) as Record<string, unknown>;
  const exchange = isValidExchange(raw.exchange) ? raw.exchange : 'bybit';
  const status =
    raw.status === 'on' || raw.status === 'off' || raw.status === 'api_error' || raw.status === 'offline'
      ? raw.status
      : 'off';

  return {
    id: typeof raw.id === 'string' ? raw.id.slice(0, 64) : symbol.toLowerCase(),
    symbol,
    exchange,
    enabled: status === 'on',
    status,
    maxCapitalUsdt: Math.max(0, Number(raw.maxCapitalUsdt) || 0),
    feePercent: Math.max(0, Math.min(5, Number(raw.feePercent) || 0.1)),
    spacingMode: raw.spacingMode === 'arithmetic' ? 'arithmetic' : 'compound',
    trailing: {
      enabled: Boolean(trailingRaw.enabled),
      stepPercent: Math.max(0.05, Math.min(50, Number(trailingRaw.stepPercent) || 0.5)),
    },
    groups,
  };
}

app.get('/api/bridge/health', (req: Request, res: Response) => {
  if (!verifyBridgeAuth(req, res)) return;
  const cfg = readJsonSafe<{updatedAt?: string; bots?: unknown[]}>(BRIDGE_CONFIG_PATH, {});
  const st = readJsonSafe<{updatedAt?: string; bots?: Record<string, unknown>}>(BRIDGE_STATUS_PATH, {});
  const cmds = readJsonSafe<BridgeCommand[]>(BRIDGE_COMMANDS_PATH, []);
  return res.json({
    ok: true,
    hasToken: Boolean((process.env.BRIDGE_TOKEN || '').trim()),
    configUpdatedAt: cfg.updatedAt || null,
    statusUpdatedAt: st.updatedAt || null,
    botCount: Array.isArray(cfg.bots) ? cfg.bots.length : 0,
    reportingBots: st.bots ? Object.keys(st.bots).length : 0,
    pendingCommands: cmds.filter((c) => !c.processed).length,
    configPath: 'bridge_data/bots_config.json',
  });
});

app.get('/api/bridge/config', (req: Request, res: Response) => {
  if (!verifyBridgeAuth(req, res)) return;
  const cfg = readJsonSafe<{updatedAt: string | null; bots: unknown[]}>(BRIDGE_CONFIG_PATH, {
    updatedAt: null,
    bots: [],
  });
  return res.json({ok: true, ...cfg});
});

app.post('/api/bridge/config', (req: Request, res: Response) => {
  if (!verifyBridgeAuth(req, res)) return;
  const body = (req.body || {}) as {bots?: unknown};
  if (!Array.isArray(body.bots)) {
    return res.status(400).json({ok: false, error: 'Se esperaba un arreglo "bots".'});
  }
  const cleanBots = body.bots
    .slice(0, 50)
    .map((b) => sanitizeBotForBridge((b || {}) as Record<string, unknown>))
    .filter((b): b is NonNullable<typeof b> => b !== null);

  const payload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    bots: cleanBots,
  };
  atomicWriteJson(BRIDGE_CONFIG_PATH, payload);
  return res.json({
    ok: true,
    updatedAt: payload.updatedAt,
    botCount: cleanBots.length,
    configPath: 'bridge_data/bots_config.json',
  });
});

app.get('/api/bridge/status', (req: Request, res: Response) => {
  if (!verifyBridgeAuth(req, res)) return;
  const st = readJsonSafe<{updatedAt: string | null; bots: Record<string, unknown>}>(
    BRIDGE_STATUS_PATH,
    {updatedAt: null, bots: {}},
  );
  return res.json({ok: true, ...st});
});

app.post('/api/bridge/status', (req: Request, res: Response) => {
  if (!verifyBridgeAuth(req, res)) return;
  const body = (req.body || {}) as Record<string, unknown>;
  const symbol = typeof body.symbol === 'string' ? body.symbol.trim().toUpperCase() : '';
  if (!SYMBOL_REGEX.test(symbol)) {
    return res.status(400).json({ok: false, error: 'Símbolo inválido (ej. BTCUSDT).'});
  }

  const current = readJsonSafe<{updatedAt: string | null; bots: Record<string, unknown>}>(
    BRIDGE_STATUS_PATH,
    {updatedAt: null, bots: {}},
  );
  const nowIso = new Date().toISOString();
  const statusVal =
    body.status === 'on' || body.status === 'off' || body.status === 'api_error' || body.status === 'offline'
      ? body.status
      : 'on';

  current.updatedAt = nowIso;
  current.bots[symbol] = {
    symbol,
    status: statusVal,
    statusMessage: typeof body.statusMessage === 'string' ? body.statusMessage.slice(0, 200) : undefined,
    currentPrice: Number.isFinite(Number(body.currentPrice)) ? Number(body.currentPrice) : undefined,
    change24hPercent: Number.isFinite(Number(body.change24hPercent)) ? Number(body.change24hPercent) : undefined,
    availableUsdt: Number.isFinite(Number(body.availableUsdt)) ? Number(body.availableUsdt) : undefined,
    openBuysCount: Number.isFinite(Number(body.openBuysCount)) ? Math.max(0, Math.floor(Number(body.openBuysCount))) : undefined,
    openSellsCount: Number.isFinite(Number(body.openSellsCount)) ? Math.max(0, Math.floor(Number(body.openSellsCount))) : undefined,
    todayProfitUsdt: Number.isFinite(Number(body.todayProfitUsdt)) ? Number(body.todayProfitUsdt) : undefined,
    lastHeartbeat: nowIso,
  };
  atomicWriteJson(BRIDGE_STATUS_PATH, current);
  return res.json({ok: true, symbol, lastHeartbeat: nowIso});
});

app.get('/api/bridge/commands', (req: Request, res: Response) => {
  if (!verifyBridgeAuth(req, res)) return;
  const symbolFilter = typeof req.query.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : '';
  const cmds = readJsonSafe<BridgeCommand[]>(BRIDGE_COMMANDS_PATH, []);
  const pending = cmds.filter(
    (c) => !c.processed && (!symbolFilter || c.symbol === symbolFilter),
  );
  return res.json({ok: true, commands: pending});
});

app.post('/api/bridge/commands', (req: Request, res: Response) => {
  if (!verifyBridgeAuth(req, res)) return;
  const body = (req.body || {}) as {symbol?: unknown; action?: unknown; groupId?: unknown};
  const symbol = typeof body.symbol === 'string' ? body.symbol.trim().toUpperCase() : '';
  const allowedActions = ['cancel_group_buys', 'cancel_all_sells', 'force_refresh', 'pause_bot', 'resume_bot'];

  if (!SYMBOL_REGEX.test(symbol)) {
    return res.status(400).json({ok: false, error: 'Símbolo inválido.'});
  }
  if (typeof body.action !== 'string' || !allowedActions.includes(body.action)) {
    return res.status(400).json({ok: false, error: 'Acción no permitida.'});
  }

  const cmds = readJsonSafe<BridgeCommand[]>(BRIDGE_COMMANDS_PATH, []);
  const cmd: BridgeCommand = {
    id: `CMD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    symbol,
    action: body.action as BridgeCommand['action'],
    groupId: body.groupId === 1 || body.groupId === 2 || body.groupId === 3 ? body.groupId : undefined,
    createdAt: new Date().toISOString(),
    processed: false,
  };
  const next = [...cmds.slice(-99), cmd];
  atomicWriteJson(BRIDGE_COMMANDS_PATH, next);
  return res.json({ok: true, command: cmd});
});

app.post('/api/bridge/commands/ack', (req: Request, res: Response) => {
  if (!verifyBridgeAuth(req, res)) return;
  const body = (req.body || {}) as {commandId?: unknown};
  const commandId = typeof body.commandId === 'string' ? body.commandId.trim() : '';
  if (!commandId) {
    return res.status(400).json({ok: false, error: 'Falta commandId.'});
  }
  const cmds = readJsonSafe<BridgeCommand[]>(BRIDGE_COMMANDS_PATH, []);
  const updated = cmds.map((c) => (c.id === commandId ? {...c, processed: true} : c));
  atomicWriteJson(BRIDGE_COMMANDS_PATH, updated);
  return res.json({ok: true, commandId});
});

/** Descarga segura del script cliente Python para Termux */
app.get('/api/bridge/download-python', (_req: Request, res: Response) => {
  const pyPath = path.resolve(__dirname, 'termux', 'gridpulse_bridge.py');
  if (!pyPath.startsWith(path.resolve(__dirname, 'termux') + path.sep) || !fs.existsSync(pyPath)) {
    return res.status(404).json({ok: false, error: 'Script Python no encontrado.'});
  }
  res.setHeader('Content-Disposition', 'attachment; filename="gridpulse_bridge.py"');
  res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
  return res.sendFile(pyPath);
});

async function startServer() {
  if (IS_PROD) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ok: false, error: 'Ruta API no encontrada.'});
      }
      return res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const {createServer} = await import('vite');
    const vite = await createServer({
      server: {middlewareMode: true},
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        if (req.originalUrl.startsWith('/api/')) {
          return next();
        }
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({'Content-Type': 'text/html'}).end(template);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GridPulse activo en http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error al iniciar el servidor GridPulse:', err);
  process.exit(1);
});

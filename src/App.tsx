import {
  BarChart3,
  KeyRound,
  LayoutGrid,
  ListOrdered,
  Moon,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {ConfirmModal} from './components/common/ConfirmModal';
import {OfflineIndicator} from './components/common/OfflineIndicator';
import {PinPadModal} from './components/common/PinPadModal';
import {PWAInstallButton} from './components/common/PWAInstallButton';
import {ToastContainer} from './components/common/ToastContainer';
import {AddBotScreen} from './screens/AddBotScreen';
import {ApiExchangeScreen} from './screens/ApiExchangeScreen';
import {BotDetailScreen} from './screens/BotDetailScreen';
import {GridConfigScreen} from './screens/GridConfigScreen';
import {HomeScreen} from './screens/HomeScreen';
import {OpenOrdersScreen} from './screens/OpenOrdersScreen';
import {ReportsScreen} from './screens/ReportsScreen';
import {SettingsScreen} from './screens/SettingsScreen';
import {buildSafeBackupJson, clearState, loadState, saveState} from './store/storage';
import type {
  AppRoute,
  AppSettings,
  BotConfig,
  GridGroupConfig,
  GridGroupNumber,
  GridSpacingMode,
  MaskedApiProfile,
  PersistedState,
  TelegramConfig,
  ToastMessage,
} from './types/trading';
import {generateSaltHex, hashPin, verifyPin} from './utils/security';

interface ConfirmState {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'warning' | 'primary';
  action: () => void;
}

const NAV_ITEMS: Array<{id: AppRoute; label: string; shortLabel: string; icon: typeof LayoutGrid}> = [
  {id: 'home', label: 'Inicio', shortLabel: 'Inicio', icon: LayoutGrid},
  {id: 'orders', label: 'Órdenes abiertas', shortLabel: 'Órdenes', icon: ListOrdered},
  {id: 'api', label: 'API y Exchange', shortLabel: 'API', icon: KeyRound},
  {id: 'reports', label: 'Reportes', shortLabel: 'Reportes', icon: BarChart3},
  {id: 'settings', label: 'Ajustes', shortLabel: 'Ajustes', icon: Settings},
];

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [route, setRoute] = useState<AppRoute>('home');
  const [activeBotId, setActiveBotId] = useState<string | null>(null);
  const [apiInitialBotId, setApiInitialBotId] = useState<string | undefined>(undefined);
  const [ordersInitialBotFilter, setOrdersInitialBotFilter] = useState<string>('all');
  const [refreshingPrices, setRefreshingPrices] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [bridgeToken, setBridgeToken] = useState('');

  // Seguridad PIN en memoria de sesión
  const [appUnlocked, setAppUnlocked] = useState(() => {
    const initial = loadState();
    return !(initial.settings.pin.enabled && initial.settings.pin.requireOnAppOpen);
  });
  const [apiUnlocked, setApiUnlocked] = useState(false);
  const [showApiPinModal, setShowApiPinModal] = useState(false);
  const [showSetupPinModal, setShowSetupPinModal] = useState(false);

  const [confirm, setConfirm] = useState<ConfirmState>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Confirmar',
    tone: 'danger',
    action: () => {},
  });

  // Persiste cambios localmente
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Sincroniza clase .dark y theme-color
  useEffect(() => {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0B0E11' : '#F4F6F9');
    }
  }, [state.settings.theme]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), {id, type, title, description}]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const bridgeHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = {'Content-Type': 'application/json'};
    if (bridgeToken.trim()) {
      h.Authorization = `Bearer ${bridgeToken.trim()}`;
    }
    return h;
  }, [bridgeToken]);

  const syncBridgeConfig = useCallback(
    async (silent = false) => {
      try {
        const res = await fetch('/api/bridge/config', {
          method: 'POST',
          headers: bridgeHeaders(),
          body: JSON.stringify({bots: state.bots}),
        });
        const data = (await res.json()) as {ok?: boolean; botCount?: number; error?: string};
        if (!res.ok || !data.ok) {
          if (!silent) {
            notify('error', 'Error al sincronizar', data.error || 'No se pudo escribir bots_config.json.');
          }
          return;
        }
        if (!silent) {
          notify(
            'success',
            'Configuración enviada a Termux',
            `${data.botCount || state.bots.length} bots actualizados en bridge_data/bots_config.json.`,
          );
        }
      } catch {
        if (!silent) {
          notify('error', 'Puente no disponible', 'Verifica que GridPulse esté corriendo en Termux.');
        }
      }
    },
    [bridgeHeaders, notify, state.bots],
  );

  const pullBridgeStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (bridgeToken.trim()) {
        headers.Authorization = `Bearer ${bridgeToken.trim()}`;
      }
      const res = await fetch('/api/bridge/status', {headers});
      const data = (await res.json()) as {
        ok?: boolean;
        bots?: Record<
          string,
          {
            symbol: string;
            status?: BotConfig['status'];
            statusMessage?: string;
            currentPrice?: number;
            change24hPercent?: number;
            availableUsdt?: number;
            openBuysCount?: number;
            openSellsCount?: number;
            todayProfitUsdt?: number;
            lastHeartbeat?: string;
          }
        >;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        notify('error', 'No se pudo leer Termux', data.error || 'Error al consultar /api/bridge/status.');
        return;
      }
      const reports = data.bots || {};
      const count = Object.keys(reports).length;
      if (count === 0) {
        notify(
          'info',
          'Esperando bots de Python',
          'Aún no hay reportes. Ejecuta: python gridpulse_bridge.py --test',
        );
        return;
      }
      setState((prev) => ({
        ...prev,
        bots: prev.bots.map((bot) => {
          const rep = reports[bot.symbol.toUpperCase()];
          if (!rep) return bot;
          const nextPrice =
            typeof rep.currentPrice === 'number' && rep.currentPrice > 0
              ? rep.currentPrice
              : bot.currentPrice;
          const nowTime = new Date().toLocaleTimeString('es-ES', {
            hour: '2-digit',
            minute: '2-digit',
          });
          return {
            ...bot,
            status: rep.status || bot.status,
            statusMessage: rep.statusMessage ?? bot.statusMessage,
            currentPrice: nextPrice,
            change24hPercent:
              typeof rep.change24hPercent === 'number' ? rep.change24hPercent : bot.change24hPercent,
            availableUsdt:
              typeof rep.availableUsdt === 'number' ? rep.availableUsdt : bot.availableUsdt,
            openBuysCount:
              typeof rep.openBuysCount === 'number' ? rep.openBuysCount : bot.openBuysCount,
            openSellsCount:
              typeof rep.openSellsCount === 'number' ? rep.openSellsCount : bot.openSellsCount,
            todayProfitUsdt:
              typeof rep.todayProfitUsdt === 'number' ? rep.todayProfitUsdt : bot.todayProfitUsdt,
            priceSource: typeof rep.currentPrice === 'number' ? 'live' : bot.priceSource,
            lastPriceUpdate: rep.lastHeartbeat || new Date().toISOString(),
            priceHistory:
              typeof rep.currentPrice === 'number' && rep.currentPrice > 0
                ? [...bot.priceHistory.slice(-23), {time: nowTime, price: nextPrice}]
                : bot.priceHistory,
          };
        }),
      }));
      notify('success', 'Estado recibido de Termux', `${count} bot(s) actualizados desde Python.`);
    } catch {
      notify('error', 'Sin conexión al puente', 'Verifica que el servidor local esté activo.');
    }
  }, [bridgeToken, notify]);

  const sendBridgeCommand = useCallback(
    async (symbol: string, action: 'cancel_group_buys' | 'cancel_all_sells', groupId?: GridGroupNumber) => {
      try {
        await fetch('/api/bridge/commands', {
          method: 'POST',
          headers: bridgeHeaders(),
          body: JSON.stringify({symbol, action, groupId}),
        });
      } catch {
        // Silencioso en modo demo/offline
      }
    },
    [bridgeHeaders],
  );

  // Auto-sincroniza cambios de bots/grillas hacia bridge_data/bots_config.json
  useEffect(() => {
    if (!state.settings.autoSyncBridge) return;
    const timer = window.setTimeout(() => {
      void syncBridgeConfig(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [state.bots, state.settings.autoSyncBridge, syncBridgeConfig]);

  const navigate = (nextRoute: AppRoute, options?: {botId?: string; ordersFilter?: string}) => {
    if (options?.botId !== undefined) {
      setActiveBotId(options.botId);
    }
    if (nextRoute === 'api') {
      setApiInitialBotId(options?.botId);
    }
    if (nextRoute === 'orders') {
      setOrdersInitialBotFilter(options?.ordersFilter || 'all');
    }
    setRoute(nextRoute);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  // Consulta real de precio Spot en el servidor para uno o todos los bots
  const fetchLiveTickerForBot = useCallback(async (bot: BotConfig): Promise<BotConfig | null> => {
    try {
      const res = await fetch(
        `/api/market/ticker?exchange=${encodeURIComponent(bot.exchange)}&symbol=${encodeURIComponent(bot.symbol)}`,
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        ok?: boolean;
        price?: number;
        change24h?: number;
        updatedAt?: string;
      };
      if (!data.ok || !data.price || !Number.isFinite(data.price)) return null;
      const nowTime = new Date().toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'});
      const nextHistory = [...bot.priceHistory.slice(-23), {time: nowTime, price: data.price}];
      return {
        ...bot,
        currentPrice: data.price,
        change24hPercent: typeof data.change24h === 'number' ? data.change24h : bot.change24hPercent,
        priceSource: 'live',
        lastPriceUpdate: data.updatedAt || new Date().toISOString(),
        priceHistory: nextHistory,
      };
    } catch {
      return null;
    }
  }, []);

  const handleRefreshAllPrices = async () => {
    setRefreshingPrices(true);
    let updatedCount = 0;
    const results = await Promise.all(state.bots.map((b) => fetchLiveTickerForBot(b)));
    setState((prev) => ({
      ...prev,
      bots: prev.bots.map((b) => {
        const match = results.find((r) => r && r.id === b.id);
        if (match) {
          updatedCount += 1;
          return match;
        }
        return b;
      }),
    }));
    setRefreshingPrices(false);
    if (updatedCount > 0) {
      notify(
        'success',
        'Precios actualizados',
        `Se actualizaron ${updatedCount} de ${state.bots.length} pares desde el exchange.`,
      );
    } else {
      notify(
        'warning',
        'Sin respuesta de mercado',
        'No se pudieron consultar precios en vivo. Se mantienen los valores locales/demo.',
      );
    }
  };

  const handleRefreshSinglePrice = async (botId: string) => {
    const bot = state.bots.find((b) => b.id === botId);
    if (!bot) return;
    setRefreshingPrices(true);
    const updated = await fetchLiveTickerForBot(bot);
    setRefreshingPrices(false);
    if (updated) {
      setState((prev) => ({
        ...prev,
        bots: prev.bots.map((b) => (b.id === botId ? updated : b)),
      }));
      notify('success', `${bot.symbol} actualizado`, `Precio en vivo: ${updated.currentPrice} USDT`);
    } else {
      notify('warning', 'Precio no disponible', 'Se mantiene el precio actual de referencia.');
    }
  };

  const applyBotPowerToggle = (botId: string, turnOn: boolean) => {
    setState((prev) => ({
      ...prev,
      bots: prev.bots.map((b) =>
        b.id === botId
          ? {
              ...b,
              status: turnOn ? 'on' : 'off',
              statusMessage: turnOn ? undefined : b.statusMessage,
            }
          : b,
      ),
    }));
    const target = state.bots.find((b) => b.id === botId);
    notify(
      turnOn ? 'success' : 'info',
      `${target?.symbol || 'Bot'} ${turnOn ? 'encendido' : 'apagado'}`,
      turnOn
        ? 'El bot está listo para operar con sus grupos activos.'
        : 'Se detuvo la creación de nuevas órdenes.',
    );
  };

  const handleTogglePower = (bot: BotConfig) => {
    const isRunning = bot.status === 'on';
    if (!isRunning) {
      if (bot.status === 'api_error') {
        setConfirm({
          open: true,
          title: `Encender ${bot.symbol} con alerta`,
          description:
            'Este bot tiene un error reciente de API. ¿Deseas encenderlo de todas formas o revisar primero sus credenciales?',
          confirmLabel: 'Encender igual',
          tone: 'warning',
          action: () => {
            setConfirm((c) => ({...c, open: false}));
            applyBotPowerToggle(bot.id, true);
          },
        });
        return;
      }
      applyBotPowerToggle(bot.id, true);
      return;
    }

    const openOrdersCount = state.orders.filter((o) => o.botId === bot.id).length;
    if (openOrdersCount > 0) {
      setConfirm({
        open: true,
        title: `¿Apagar ${bot.symbol}?`,
        description: `Este bot tiene ${openOrdersCount} órdenes abiertas. Apagarlo detendrá nuevas grillas, pero tus órdenes existentes seguirán listadas hasta que las canceles.`,
        confirmLabel: 'Apagar bot',
        tone: 'danger',
        action: () => {
          setConfirm((c) => ({...c, open: false}));
          applyBotPowerToggle(bot.id, false);
        },
      });
      return;
    }
    applyBotPowerToggle(bot.id, false);
  };

  const handleUpdateBot = (nextBot: BotConfig) => {
    setState((prev) => ({
      ...prev,
      bots: prev.bots.map((b) => (b.id === nextBot.id ? nextBot : b)),
    }));
  };

  const handleSaveGrids = (
    botId: string,
    groups: [GridGroupConfig, GridGroupConfig, GridGroupConfig],
    spacingMode: GridSpacingMode,
    maxCapitalUsdt: number,
  ) => {
    setState((prev) => ({
      ...prev,
      bots: prev.bots.map((b) =>
        b.id === botId ? {...b, groups, spacingMode, maxCapitalUsdt} : b,
      ),
    }));
    notify('success', 'Grillas guardadas', 'Los 3 grupos encadenados quedaron actualizados.');
    navigate('bot-detail', {botId});
  };

  const handleCreateBot = (newBot: BotConfig) => {
    setState((prev) => ({...prev, bots: [...prev.bots, newBot]}));
    notify('success', `${newBot.symbol} agregado`, 'Ya puedes ajustar sus 3 grupos de grillas.');
    navigate('bot-grids', {botId: newBot.id});
  };

  const handleRequestDeleteBot = (botId: string) => {
    const bot = state.bots.find((b) => b.id === botId);
    if (!bot) return;
    setConfirm({
      open: true,
      title: `¿Eliminar ${bot.symbol}?`,
      description:
        'Se eliminará la configuración de este bot y sus órdenes simuladas del panel local. No afecta tu cuenta del exchange.',
      confirmLabel: 'Eliminar bot',
      tone: 'danger',
      action: () => {
        setConfirm((c) => ({...c, open: false}));
        setState((prev) => ({
          ...prev,
          bots: prev.bots.filter((b) => b.id !== botId),
          orders: prev.orders.filter((o) => o.botId !== botId),
        }));
        notify('info', `${bot.symbol} eliminado`);
        navigate('home');
      },
    });
  };

  const handleCancelOrder = (orderId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== orderId),
    }));
    notify('info', 'Orden cancelada', `Se canceló la orden ${orderId}.`);
  };

  const handleRequestCancelGroupBuys = (botId: string, groupId: GridGroupNumber) => {
    const bot = state.bots.find((b) => b.id === botId);
    const count = state.orders.filter(
      (o) => o.botId === botId && o.side === 'buy' && o.groupId === groupId,
    ).length;
    if (count === 0) return;

    setConfirm({
      open: true,
      title: `Cancelar compras del Grupo ${groupId}`,
      description: `Se cancelarán ${count} órdenes de compra abiertas en ${bot?.symbol || 'este bot'} (Grupo ${groupId}).`,
      confirmLabel: 'Cancelar compras',
      tone: 'danger',
      action: () => {
        setConfirm((c) => ({...c, open: false}));
        if (bot?.symbol) {
          void sendBridgeCommand(bot.symbol, 'cancel_group_buys', groupId);
        }
        setState((prev) => ({
          ...prev,
          orders: prev.orders.filter(
            (o) => !(o.botId === botId && o.side === 'buy' && o.groupId === groupId),
          ),
        }));
        notify(
          'info',
          'Compras canceladas',
          `${count} órdenes de compra del G${groupId} eliminadas y enviadas al puente Termux.`,
        );
      },
    });
  };

  const handleRequestCancelAllSells = (botId: string) => {
    const bot = state.bots.find((b) => b.id === botId);
    const count = state.orders.filter((o) => o.botId === botId && o.side === 'sell').length;
    if (count === 0) return;

    setConfirm({
      open: true,
      title: `¿Cancelar todas las ventas de ${bot?.symbol || 'este bot'}?`,
      description: `Se cancelarán ${count} órdenes de venta abiertas. Asegúrate de que es lo que deseas antes de confirmar.`,
      confirmLabel: 'Cancelar todas las ventas',
      tone: 'danger',
      action: () => {
        setConfirm((c) => ({...c, open: false}));
        if (bot?.symbol) {
          void sendBridgeCommand(bot.symbol, 'cancel_all_sells');
        }
        setState((prev) => ({
          ...prev,
          orders: prev.orders.filter((o) => !(o.botId === botId && o.side === 'sell')),
        }));
        notify(
          'warning',
          'Ventas canceladas',
          `${count} órdenes de venta canceladas y enviadas al puente Termux.`,
        );
      },
    });
  };

  const handleSaveSharedApi = (profile: MaskedApiProfile) => {
    setState((prev) => ({
      ...prev,
      settings: {...prev.settings, sharedApi: profile},
      bots: prev.bots.map((b) =>
        b.useSharedApi && b.status === 'api_error' && profile.status === 'connected'
          ? {...b, status: 'off', statusMessage: undefined}
          : b,
      ),
    }));
  };

  const handleToggleBotSharedApi = (botId: string, useShared: boolean) => {
    setState((prev) => ({
      ...prev,
      bots: prev.bots.map((b) => (b.id === botId ? {...b, useSharedApi: useShared} : b)),
    }));
  };

  const handleSaveBotCustomApi = (botId: string, profile: MaskedApiProfile) => {
    setState((prev) => ({
      ...prev,
      bots: prev.bots.map((b) =>
        b.id === botId
          ? {
              ...b,
              exchange: profile.exchange,
              customApi: profile,
              status: profile.status === 'connected' && b.status === 'api_error' ? 'off' : b.status,
              statusMessage: profile.status === 'connected' ? undefined : b.statusMessage,
            }
          : b,
      ),
    }));
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setState((prev) => ({...prev, settings}));
  };

  const handleUpdateTelegram = (telegram: TelegramConfig) => {
    setState((prev) => ({...prev, settings: {...prev.settings, telegram}}));
  };

  const handleSetupPin = async (pin: string) => {
    const salt = generateSaltHex();
    const hash = await hashPin(pin, salt);
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        pin: {
          ...prev.settings.pin,
          enabled: true,
          salt,
          hash,
        },
      },
    }));
    setApiUnlocked(true);
    setAppUnlocked(true);
    setShowSetupPinModal(false);
    notify('success', 'PIN de seguridad activado', 'Guardado únicamente como hash cifrado local.');
  };

  const handleDisablePin = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        pin: {enabled: false, requireOnAppOpen: false, requireOnApiSection: true},
      },
    }));
    setApiUnlocked(true);
    setAppUnlocked(true);
    notify('info', 'PIN desactivado');
  };

  const handleExportBackup = () => {
    const json = buildSafeBackupJson(state);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'gridpulse-respaldo.json';
    link.click();
    URL.revokeObjectURL(url);
    notify('success', 'Respaldo exportado', 'Sin PIN ni API Secrets completos.');
  };

  const handleRequestResetDemo = () => {
    setConfirm({
      open: true,
      title: '¿Restablecer datos demo?',
      description:
        'Se restaurarán los 5 bots iniciales (BTC, ETH, MNT, THETA y SHIB), órdenes simuladas y reportes de ejemplo.',
      confirmLabel: 'Restablecer',
      tone: 'warning',
      action: () => {
        setConfirm((c) => ({...c, open: false}));
        setState(clearState());
        setApiUnlocked(true);
        setAppUnlocked(true);
        notify('info', 'Datos demo restaurados');
        navigate('home');
      },
    });
  };

  const activeBot = state.bots.find((b) => b.id === activeBotId) || state.bots[0];

  const isNavActive = (itemId: AppRoute) => {
    if (itemId === 'home') {
      return route === 'home' || route === 'bot-detail' || route === 'bot-grids' || route === 'add-bot';
    }
    return route === itemId;
  };

  // Pantalla de bloqueo opcional al abrir la app
  if (!appUnlocked && state.settings.pin.enabled) {
    return (
      <>
        <PinPadModal
          open
          fullscreen
          mode="unlock"
          title="GridPulse bloqueado"
          subtitle="Ingresa tu PIN de 4 dígitos para acceder a tus bots Spot Grid."
          onVerify={async (pin) => {
            const ok = await verifyPin(pin, state.settings.pin.salt, state.settings.pin.hash);
            if (ok) setAppUnlocked(true);
            return ok;
          }}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 dark:bg-[#0B0E11] dark:text-[#F0F3F7]">
      {/* Barra lateral fija en escritorio */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-6 dark:border-[#1E242D] dark:bg-[#0F1318] lg:flex">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center gap-2.5 px-2 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B0E11] border border-[#262D38]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <line x1="4" y1="17" x2="20" y2="17" stroke="#16C784" strokeWidth="2" strokeLinecap="round" />
              <line x1="4" y1="12" x2="20" y2="12" stroke="#F5A623" strokeWidth="2" strokeLinecap="round" />
              <line x1="4" y1="7" x2="20" y2="7" stroke="#EA3943" strokeWidth="2" strokeLinecap="round" />
              <polyline points="4,16 9,13 13,14 20,7" fill="none" stroke="#F0F3F7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F0F3F7]">
            GridPulse
          </span>
        </button>

        <nav className="mt-8 flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F5A623]/12 text-[#F5A623]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#8C96A5] dark:hover:bg-[#171C24] dark:hover:text-[#F0F3F7]'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-[#1E242D]">
          <button
            type="button"
            onClick={() => navigate('add-bot')}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#F5A623] px-4 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412]"
          >
            <Plus className="h-4 w-4" />
            <span>Agregar bot</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={() =>
              handleUpdateSettings({
                ...state.settings,
                theme: state.settings.theme === 'dark' ? 'light' : 'dark',
              })
            }
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-[#222933] dark:text-[#8C96A5] dark:hover:bg-[#171C24]"
          >
            {state.settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{state.settings.theme === 'dark' ? 'Cambiar a claro' : 'Cambiar a oscuro'}</span>
          </button>
        </div>
      </aside>

      {/* Cabecera compacta móvil */}
      <header className="sticky top-0 z-30 flex h-[54px] items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md dark:border-[#1E242D] dark:bg-[#0B0E11]/95 lg:hidden">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-[#F0F3F7] whitespace-nowrap shrink-0"
        >
          GridPulse
        </button>

        <button
          type="button"
          onClick={() => navigate('add-bot')}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#F5A623] px-3 text-xs font-semibold text-[#0B0E11] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo</span>
        </button>
      </header>

      {/* Contenido principal */}
      <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:ml-64 lg:max-w-none lg:px-8 lg:pb-12 lg:pt-8">
        {route === 'home' && (
          <HomeScreen
            bots={state.bots}
            orders={state.orders}
            mode={state.settings.mode}
            refreshingPrices={refreshingPrices}
            onRefreshPrices={handleRefreshAllPrices}
            onTogglePower={handleTogglePower}
            onOpenDetail={(botId) => navigate('bot-detail', {botId})}
            onOpenGrids={(botId) => navigate('bot-grids', {botId})}
            onOpenAddBot={() => navigate('add-bot')}
            onOpenApi={() => navigate('api')}
          />
        )}

        {route === 'bot-detail' && activeBot && (
          <BotDetailScreen
            bot={activeBot}
            orders={state.orders}
            maxGridsPerBot={state.settings.maxGridsPerBot}
            minCapitalPerGridUsdt={state.settings.minCapitalPerGridUsdt}
            refreshing={refreshingPrices}
            onBack={() => navigate('home')}
            onTogglePower={handleTogglePower}
            onRefreshPrice={handleRefreshSinglePrice}
            onUpdateBot={handleUpdateBot}
            onOpenGrids={(botId) => navigate('bot-grids', {botId})}
            onOpenOrders={(botId) => navigate('orders', {ordersFilter: botId})}
            onOpenApi={(botId) => navigate('api', {botId})}
            onRequestCancelGroupBuys={handleRequestCancelGroupBuys}
            onRequestCancelAllSells={handleRequestCancelAllSells}
            onRequestDeleteBot={handleRequestDeleteBot}
          />
        )}

        {route === 'bot-grids' && activeBot && (
          <GridConfigScreen
            bot={activeBot}
            maxGridsPerBot={state.settings.maxGridsPerBot}
            minCapitalPerGridUsdt={state.settings.minCapitalPerGridUsdt}
            refreshing={refreshingPrices}
            onBack={() => navigate('bot-detail', {botId: activeBot.id})}
            onRefreshPrice={handleRefreshSinglePrice}
            onSaveGrids={handleSaveGrids}
          />
        )}

        {route === 'api' && (
          <ApiExchangeScreen
            bots={state.bots}
            settings={state.settings}
            initialBotId={apiInitialBotId}
            isUnlocked={apiUnlocked}
            onRequestUnlock={() => setShowApiPinModal(true)}
            onSaveSharedApi={handleSaveSharedApi}
            onToggleBotSharedApi={handleToggleBotSharedApi}
            onSaveBotCustomApi={handleSaveBotCustomApi}
            onNotify={notify}
          />
        )}

        {route === 'orders' && (
          <OpenOrdersScreen
            bots={state.bots}
            orders={state.orders}
            initialBotFilter={ordersInitialBotFilter}
            onRefresh={() => {
              notify('info', 'Órdenes actualizadas', `Total abiertas: ${state.orders.length}`);
            }}
            onCancelOrder={handleCancelOrder}
            onRequestCancelGroupBuys={handleRequestCancelGroupBuys}
            onRequestCancelAllSells={handleRequestCancelAllSells}
          />
        )}

        {route === 'reports' && (
          <ReportsScreen
            trades={state.trades}
            telegram={state.settings.telegram}
            onUpdateTelegram={handleUpdateTelegram}
            onNotify={notify}
          />
        )}

        {route === 'settings' && (
          <SettingsScreen
            settings={state.settings}
            bridgeToken={bridgeToken}
            onChangeBridgeToken={setBridgeToken}
            onSyncBridgeConfig={() => syncBridgeConfig(false)}
            onPullBridgeStatus={pullBridgeStatus}
            onUpdateSettings={handleUpdateSettings}
            onOpenSetupPin={() => setShowSetupPinModal(true)}
            onDisablePin={handleDisablePin}
            onExportBackup={handleExportBackup}
            onRequestResetDemo={handleRequestResetDemo}
            onNotify={notify}
          />
        )}

        {route === 'add-bot' && (
          <AddBotScreen
            existingSymbols={state.bots.map((b) => b.symbol)}
            defaultExchange={state.settings.sharedApi.exchange}
            defaultFeePercent={state.settings.defaultFeePercent}
            onBack={() => navigate('home')}
            onCreateBot={handleCreateBot}
            onNotify={notify}
          />
        )}
      </main>

      {/* Barra de navegación inferior móvil */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-[64px] grid-cols-5 items-center border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md dark:border-[#1E242D] dark:bg-[#0B0E11]/95 lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[#F5A623]' : 'text-slate-500 dark:text-[#8C96A5]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modales y notificaciones */}
      <ConfirmModal
        open={confirm.open}
        title={confirm.title}
        description={confirm.description}
        confirmLabel={confirm.confirmLabel}
        tone={confirm.tone}
        onConfirm={confirm.action}
        onCancel={() => setConfirm((c) => ({...c, open: false}))}
      />

      <PinPadModal
        open={showApiPinModal}
        mode="unlock"
        title="Desbloquear API y Exchange"
        subtitle="Ingresa tu PIN para ver y modificar tus conexiones."
        onVerify={async (pin) => {
          const ok = await verifyPin(pin, state.settings.pin.salt, state.settings.pin.hash);
          if (ok) {
            setApiUnlocked(true);
            setShowApiPinModal(false);
          }
          return ok;
        }}
        onCancel={() => setShowApiPinModal(false)}
      />

      <PinPadModal
        open={showSetupPinModal}
        mode="setup"
        onSetupComplete={handleSetupPin}
        onCancel={() => setShowSetupPinModal(false)}
      />

      <OfflineIndicator />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

import {
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Moon,
  RotateCcw,
  Send,
  Sun,
} from 'lucide-react';
import React, {useState} from 'react';
import type {AppSettings} from '../types/trading';
import {maskLast4} from '../utils/security';
import {PWAInstallButton} from '../components/common/PWAInstallButton';
import {Switch} from '../components/common/Switch';
import {TermuxBridgeCard} from '../components/settings/TermuxBridgeCard';

interface SettingsScreenProps {
  settings: AppSettings;
  bridgeToken: string;
  onChangeBridgeToken: (next: string) => void;
  onSyncBridgeConfig: () => Promise<void>;
  onPullBridgeStatus: () => Promise<void>;
  onUpdateSettings: (next: AppSettings) => void;
  onOpenSetupPin: () => void;
  onDisablePin: () => void;
  onExportBackup: () => void;
  onRequestResetDemo: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  bridgeToken,
  onChangeBridgeToken,
  onSyncBridgeConfig,
  onPullBridgeStatus,
  onUpdateSettings,
  onOpenSetupPin,
  onDisablePin,
  onExportBackup,
  onRequestResetDemo,
  onNotify,
}) => {
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [chatIdInput, setChatIdInput] = useState(settings.telegram.chatId);
  const [testingTelegram, setTestingTelegram] = useState(false);

  const handleSaveTelegram = () => {
    const cleanToken = tokenInput.trim();
    const hasToken = cleanToken.length > 0 || settings.telegram.hasToken;
    const tokenLast4 = cleanToken ? maskLast4(cleanToken) : settings.telegram.botTokenLast4;

    onUpdateSettings({
      ...settings,
      telegram: {
        ...settings.telegram,
        hasToken,
        botTokenLast4: tokenLast4,
        chatId: chatIdInput.trim(),
      },
    });
    if (cleanToken) setTokenInput('');
    setShowToken(false);
    onNotify('success', 'Telegram guardado', 'Configuración de alertas actualizada localmente.');
  };

  const handleTestTelegram = async () => {
    if (!tokenInput.trim() || !chatIdInput.trim()) {
      onNotify(
        'warning',
        'Faltan datos de Telegram',
        'Ingresa el Token del bot y tu Chat ID para enviar la prueba.',
      );
      return;
    }

    setTestingTelegram(true);
    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          botToken: tokenInput.trim(),
          chatId: chatIdInput.trim(),
          message: 'GridPulse: prueba de alertas conectada correctamente.',
        }),
      });
      const data = (await res.json()) as {ok?: boolean; message?: string};
      onUpdateSettings({
        ...settings,
        telegram: {
          ...settings.telegram,
          hasToken: true,
          botTokenLast4: maskLast4(tokenInput),
          chatId: chatIdInput.trim(),
          lastTestAt: new Date().toISOString(),
          lastTestOk: Boolean(data.ok),
        },
      });
      if (data.ok) {
        onNotify('success', 'Mensaje enviado', data.message || 'Revisa tu chat de Telegram.');
      } else {
        onNotify('error', 'Error de Telegram', data.message || 'No se pudo enviar el mensaje.');
      }
    } catch {
      onNotify('error', 'Error de red', 'No se pudo conectar con /api/telegram/test.');
    } finally {
      setTestingTelegram(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-[#8C96A5]">
          Telegram · Seguridad PIN · Reglas globales · Respaldo
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F0F3F7] sm:text-3xl">
          Ajustes generales
        </h1>
      </div>

      {/* Puente local Termux (Python) */}
      <TermuxBridgeCard
        autoSync={Boolean(settings.autoSyncBridge)}
        bridgeToken={bridgeToken}
        onChangeAutoSync={(autoSyncBridge) =>
          onUpdateSettings({...settings, autoSyncBridge})
        }
        onChangeBridgeToken={onChangeBridgeToken}
        onSyncConfigNow={onSyncBridgeConfig}
        onPullStatusNow={onPullBridgeStatus}
      />

      {/* Telegram */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#F0F3F7]">
              Integración con Telegram
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C96A5]">
              Recibe avisos instantáneos y resúmenes diarios directamente en tu celular.
            </p>
          </div>
          <Switch
            checked={settings.telegram.enabled}
            onChange={(enabled) =>
              onUpdateSettings({
                ...settings,
                telegram: {...settings.telegram, enabled},
              })
            }
            label="Activar alertas por Telegram"
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
              Token del bot de Telegram
            </span>
            <div className="relative mt-1.5">
              <input
                type={showToken ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder={
                  settings.telegram.hasToken
                    ? `Guardado (••••${settings.telegram.botTokenLast4})`
                    : '123456789:ABCdef...'
                }
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 pr-12 font-mono text-sm text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
              />
              <button
                type="button"
                onClick={() => setShowToken((v) => !v)}
                aria-label={showToken ? 'Ocultar token' : 'Mostrar token'}
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E242D]"
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
              Chat ID
            </span>
            <input
              type="text"
              placeholder="Ej. 987654321 o @mi_canal"
              value={chatIdInput}
              onChange={(e) => setChatIdInput(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={testingTelegram}
            onClick={handleTestTelegram}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-[#2A323E] dark:bg-[#1A2029] dark:text-[#F0F3F7]"
          >
            {testingTelegram ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{testingTelegram ? 'Enviando...' : 'Probar mensaje'}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveTelegram}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#F5A623] px-4 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412]"
          >
            Guardar Telegram
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2 border-t border-slate-100 pt-4 dark:border-[#1E242D] sm:grid-cols-2">
          {(
            [
              {key: 'sellFilled', label: 'Alerta de venta llenada'},
              {key: 'buyFilled', label: 'Alerta de compra llenada'},
              {key: 'apiError', label: 'Alerta de error de API'},
              {key: 'botOffline', label: 'Alerta de bot desconectado'},
            ] as const
          ).map((item) => (
            <div key={item.key} className="flex items-center justify-between py-1">
              <span className="text-sm text-slate-700 dark:text-[#CBD5E1]">{item.label}</span>
              <Switch
                checked={settings.telegram.alerts[item.key]}
                onChange={(val) =>
                  onUpdateSettings({
                    ...settings,
                    telegram: {
                      ...settings.telegram,
                      alerts: {...settings.telegram.alerts, [item.key]: val},
                    },
                  })
                }
                label={item.label}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Seguridad PIN */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5A623]/15 text-[#F5A623]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
                Seguridad con PIN (4 dígitos)
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
                {settings.pin.enabled
                  ? 'PIN activo y cifrado localmente (SHA-256 con salt).'
                  : 'Opcional. Protege la sección API y Exchange o el inicio de la app.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSetupPin}
              className="min-h-[42px] rounded-xl bg-[#F5A623] px-4 text-xs font-semibold text-[#0B0E11] hover:bg-[#E09412]"
            >
              {settings.pin.enabled ? 'Cambiar PIN' : 'Configurar PIN'}
            </button>
            {settings.pin.enabled && (
              <button
                type="button"
                onClick={onDisablePin}
                className="min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:border-[#EA3943]/40 hover:text-[#EA3943] dark:border-[#262D38] dark:text-[#CBD5E1]"
              >
                Quitar
              </button>
            )}
          </div>
        </div>

        {settings.pin.enabled && (
          <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-4 dark:border-[#1E242D] sm:grid-cols-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-700 dark:text-[#CBD5E1]">
                Pedir PIN en API y Exchange
              </span>
              <Switch
                checked={settings.pin.requireOnApiSection}
                onChange={(val) =>
                  onUpdateSettings({
                    ...settings,
                    pin: {...settings.pin, requireOnApiSection: val},
                  })
                }
                label="Pedir PIN en API y Exchange"
                tone="accent"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-700 dark:text-[#CBD5E1]">
                Pedir PIN al abrir la app
              </span>
              <Switch
                checked={settings.pin.requireOnAppOpen}
                onChange={(val) =>
                  onUpdateSettings({
                    ...settings,
                    pin: {...settings.pin, requireOnAppOpen: val},
                  })
                }
                label="Pedir PIN al abrir la app"
                tone="accent"
              />
            </div>
          </div>
        )}
      </section>

      {/* Apariencia, modo y reglas */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
            Apariencia y modo
          </h2>

          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-700 dark:text-[#CBD5E1]">Tema visual</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    theme: settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-xs font-semibold text-slate-800 dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
              >
                {settings.theme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                <span>{settings.theme === 'dark' ? 'Modo oscuro' : 'Modo claro'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-700 dark:text-[#CBD5E1]">Modo de trabajo</span>
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0E11]">
                {(['demo', 'real'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateSettings({...settings, mode: m})}
                    className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold ${
                      settings.mode === m
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
                        : 'text-slate-600 dark:text-[#8C96A5]'
                    }`}
                  >
                    {m === 'demo' ? 'Demo' : 'Real'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-700 dark:text-[#CBD5E1]">Idioma</span>
              <span className="text-xs font-medium text-slate-500 dark:text-[#8C96A5]">
                Español
              </span>
            </div>

            <div className="pt-1">
              <PWAInstallButton />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
            Reglas de validación globales
          </h2>

          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
                Máximo de grillas por bot
              </span>
              <input
                type="number"
                min={3}
                max={500}
                value={settings.maxGridsPerBot}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    maxGridsPerBot: Math.max(3, Math.min(500, Number(e.target.value) || 200)),
                  })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
                Capital mínimo por grilla (USDT)
              </span>
              <input
                type="number"
                min={1}
                value={settings.minCapitalPerGridUsdt}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    minCapitalPerGridUsdt: Math.max(1, Number(e.target.value) || 5),
                  })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
                Comisión spot estimada (%)
              </span>
              <input
                type="number"
                step={0.01}
                min={0}
                max={2}
                value={settings.defaultFeePercent}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultFeePercent: Math.max(0, Number(e.target.value) || 0.1),
                  })
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
              />
            </label>
          </div>
        </section>
      </div>

      {/* Respaldo y restablecimiento */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
            Datos locales
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#8C96A5]">
            El respaldo JSON excluye el PIN y nunca incluye API Secrets completos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-[#262D38] dark:bg-[#1A2029] dark:text-[#F0F3F7]"
          >
            <Download className="h-4 w-4" />
            <span>Exportar JSON</span>
          </button>
          <button
            type="button"
            onClick={onRequestResetDemo}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#EA3943]/35 bg-[#EA3943]/10 px-3.5 text-xs font-semibold text-[#EA3943] hover:bg-[#EA3943]/18"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restablecer demo</span>
          </button>
        </div>
      </section>
    </div>
  );
};

import {Lock, ShieldCheck} from 'lucide-react';
import React, {useState} from 'react';
import type {AppSettings, BotConfig, MaskedApiProfile} from '../types/trading';
import {ApiForm} from '../components/api/ApiForm';
import {Switch} from '../components/common/Switch';

interface ApiExchangeScreenProps {
  bots: BotConfig[];
  settings: AppSettings;
  initialBotId?: string;
  isUnlocked: boolean;
  onRequestUnlock: () => void;
  onSaveSharedApi: (profile: MaskedApiProfile) => void;
  onToggleBotSharedApi: (botId: string, useShared: boolean) => void;
  onSaveBotCustomApi: (botId: string, profile: MaskedApiProfile) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export const ApiExchangeScreen: React.FC<ApiExchangeScreenProps> = ({
  bots,
  settings,
  initialBotId,
  isUnlocked,
  onRequestUnlock,
  onSaveSharedApi,
  onToggleBotSharedApi,
  onSaveBotCustomApi,
  onNotify,
}) => {
  const [scope, setScope] = useState<'shared' | 'per-bot'>(initialBotId ? 'per-bot' : 'shared');
  const [selectedBotId, setSelectedBotId] = useState<string>(initialBotId || bots[0]?.id || '');

  const selectedBot = bots.find((b) => b.id === selectedBotId) || bots[0];
  const needsPin = settings.pin.enabled && settings.pin.requireOnApiSection && !isUnlocked;

  if (needsPin) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-[#1E242D] dark:bg-[#13171D]">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5A623]/15 text-[#F5A623]">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-xl font-bold text-slate-900 dark:text-[#F0F3F7]">
          Sección protegida por PIN
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#8C96A5]">
          Ingresa tu código de 4 dígitos para administrar tus credenciales de API y Exchange.
        </p>
        <button
          type="button"
          onClick={onRequestUnlock}
          className="mt-6 min-h-[48px] w-full rounded-xl bg-[#F5A623] px-5 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412]"
        >
          Desbloquear API y Exchange
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-[#8C96A5]">
            Bybit V5 Spot · Binance Spot · KuCoin · OKX · Gate.io
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-[#F0F3F7] sm:text-3xl">
            API y Exchange
          </h1>
        </div>

        <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-[#8C96A5]">
          <ShieldCheck className="h-4 w-4 text-[#16C784]" />
          <span>Secrets protegidos · nunca visibles tras guardar</span>
        </div>
      </div>

      {/* Selector modo compartido vs por bot */}
      <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-[#13171D] sm:w-fit">
        <button
          type="button"
          onClick={() => setScope('shared')}
          className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            scope === 'shared'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
              : 'text-slate-600 dark:text-[#8C96A5]'
          }`}
        >
          API compartida (todos los bots)
        </button>
        <button
          type="button"
          onClick={() => setScope('per-bot')}
          className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            scope === 'per-bot'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232A35] dark:text-[#F0F3F7]'
              : 'text-slate-600 dark:text-[#8C96A5]'
          }`}
        >
          API por bot
        </button>
      </div>

      {scope === 'shared' ? (
        <ApiForm
          key="shared-api-form"
          title="Credencial principal compartida"
          subtitle="Todos los bots marcados con 'Usar API compartida' se conectarán usando este perfil."
          profile={settings.sharedApi}
          onSaveProfile={onSaveSharedApi}
          onNotify={onNotify}
        />
      ) : selectedBot ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D] sm:flex-row sm:items-center sm:justify-between">
            <label className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
                Selecciona el bot
              </span>
              <select
                value={selectedBot.id}
                onChange={(e) => setSelectedBotId(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm font-semibold text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
              >
                {bots.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.symbol} ({b.useSharedApi ? 'API compartida' : 'API propia'})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
                Usar la misma API global
              </span>
              <Switch
                checked={selectedBot.useSharedApi}
                onChange={(useShared) => onToggleBotSharedApi(selectedBot.id, useShared)}
                label={`Usar API compartida en ${selectedBot.symbol}`}
                tone="accent"
              />
            </div>
          </div>

          {selectedBot.useSharedApi ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600 dark:border-[#262D38] dark:bg-[#13171D] dark:text-[#98A2B3]">
              <strong className="font-mono text-slate-900 dark:text-[#F0F3F7]">
                {selectedBot.symbol}
              </strong>{' '}
              está usando la API compartida ({settings.sharedApi.exchange.toUpperCase()} · ••••
              {settings.sharedApi.secretLast4 || '----'}). Desactiva el switch superior si deseas
              asignarle credenciales independientes.
            </div>
          ) : (
            <ApiForm
              key={`bot-api-${selectedBot.id}`}
              title={`API independiente · ${selectedBot.symbol}`}
              subtitle="Estas credenciales aplican únicamente a este bot."
              profile={
                selectedBot.customApi || {
                  exchange: selectedBot.exchange,
                  keyLast4: '',
                  secretLast4: '',
                  status: 'untested',
                  lastMessage: 'Sin credenciales independientes configuradas aún.',
                }
              }
              onSaveProfile={(profile) => onSaveBotCustomApi(selectedBot.id, profile)}
              onNotify={onNotify}
            />
          )}
        </div>
      ) : null}

      {/* Referencia de conexión Python Termux */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
        <h2 className="text-base font-bold text-slate-900 dark:text-[#F0F3F7]">
          Compatibilidad con tus bots en Termux (Android)
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#8C96A5]">
          Las pruebas de conexión reales desde este panel firman las peticiones en el servidor local usando HMAC-SHA256 sobre los endpoints oficiales de Bybit V5 Spot (<code className="font-mono">/v5/account/wallet-balance</code>) y Binance Spot (<code className="font-mono">/api/v3/account</code>). Nunca guardamos ni mostramos el API Secret completo.
        </p>
      </section>
    </div>
  );
};

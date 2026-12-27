import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  PlugZap,
  Save,
  ShieldAlert,
} from 'lucide-react';
import React, {useState} from 'react';
import {EXCHANGE_LIST, EXCHANGES} from '../../config/exchanges';
import type {ApiConnectionStatus, ExchangeId, MaskedApiProfile} from '../../types/trading';
import {formatDateTime, formatUsdt} from '../../utils/gridCalculator';
import {maskLast4} from '../../utils/security';

interface ApiFormProps {
  title: string;
  subtitle: string;
  profile: MaskedApiProfile;
  onSaveProfile: (next: MaskedApiProfile) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, description?: string) => void;
}

export const ApiForm: React.FC<ApiFormProps> = ({
  title,
  subtitle,
  profile,
  onSaveProfile,
  onNotify,
}) => {
  const [exchange, setExchange] = useState<ExchangeId>(profile.exchange);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiSecretInput, setApiSecretInput] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<ApiConnectionStatus>(profile.status);
  const [statusMsg, setStatusMsg] = useState(profile.lastMessage);
  const [detectedBalance, setDetectedBalance] = useState<number | undefined>(
    profile.detectedBalanceUsdt,
  );
  const [lastCheckedAt, setLastCheckedAt] = useState<string | undefined>(profile.lastCheckedAt);

  const meta = EXCHANGES[exchange];

  const statusDisplay =
    status === 'connected'
      ? {
          label: 'Conectada',
          color: 'text-[#16C784]',
          bg: 'bg-[#16C784]/12 border-[#16C784]/30',
          icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16C784]" />,
        }
      : status === 'expired'
        ? {
            label: 'Caducada',
            color: 'text-amber-500',
            bg: 'bg-amber-500/12 border-amber-500/30',
            icon: <Clock className="h-4 w-4 shrink-0 text-amber-500" />,
          }
        : status === 'error'
          ? {
              label: 'Error',
              color: 'text-[#EA3943]',
              bg: 'bg-[#EA3943]/12 border-[#EA3943]/30',
              icon: <AlertCircle className="h-4 w-4 shrink-0 text-[#EA3943]" />,
            }
          : {
              label: 'Sin probar',
              color: 'text-slate-500 dark:text-[#8C96A5]',
              bg: 'bg-slate-100 border-slate-200 dark:bg-[#1A2029] dark:border-[#262D38]',
              icon: <PlugZap className="h-4 w-4 shrink-0 text-slate-400" />,
            };

  const handleTest = async () => {
    if (!apiKeyInput.trim() || !apiSecretInput.trim()) {
      onNotify(
        'warning',
        'Vuelve a pegar Key y Secret para probar',
        'Por seguridad se borraron al guardar. Pégalos, pulsa primero «Probar conexión» y luego «Guardar».',
      );
      return;
    }

    setTesting(true);
    try {
      const response = await fetch('/api/exchange/test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          exchange,
          apiKey: apiKeyInput.trim(),
          apiSecret: apiSecretInput.trim(),
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        status?: ApiConnectionStatus;
        message?: string;
        availableUsdt?: number;
      };
      const nowIso = new Date().toISOString();
      const nextStatus: ApiConnectionStatus = data.status || (data.ok ? 'connected' : 'error');
      const nextMessage = data.message || (data.ok ? 'Conexión exitosa.' : 'Error al probar la conexión.');

      setStatus(nextStatus);
      setStatusMsg(nextMessage);
      setLastCheckedAt(nowIso);
      if (typeof data.availableUsdt === 'number') {
        setDetectedBalance(data.availableUsdt);
      }

      onNotify(
        data.ok ? 'success' : nextStatus === 'expired' ? 'warning' : 'error',
        data.ok ? 'Conexión verificada' : 'No se pudo conectar',
        nextMessage,
      );
    } catch {
      const nowIso = new Date().toISOString();
      setStatus('error');
      setStatusMsg('Sin respuesta del servidor local. Verifica tu red.');
      setLastCheckedAt(nowIso);
      onNotify('error', 'Error de red', 'No se pudo contactar /api/exchange/test.');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const nextKeyLast4 = apiKeyInput.trim() ? maskLast4(apiKeyInput) : profile.keyLast4;
    const nextSecretLast4 = apiSecretInput.trim() ? maskLast4(apiSecretInput) : profile.secretLast4;

    if (!nextKeyLast4 || !nextSecretLast4) {
      onNotify('warning', 'Campos requeridos', 'Ingresa API Key y API Secret antes de guardar.');
      return;
    }

    onSaveProfile({
      exchange,
      keyLast4: nextKeyLast4,
      secretLast4: nextSecretLast4,
      status,
      lastMessage:
        statusMsg ||
        `Configuración guardada para ${meta.name}. El secret completo no se almacena en pantalla.`,
      lastCheckedAt: lastCheckedAt || new Date().toISOString(),
      detectedBalanceUsdt: detectedBalance,
    });

    // Limpia inmediatamente el secret de memoria visible tras guardar
    setApiKeyInput('');
    setApiSecretInput('');
    setShowSecret(false);

    onNotify(
      'success',
      'API guardada de forma segura',
      `Solo conservamos la referencia ••••${nextSecretLast4} para mostrar en pantalla.`,
    );
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E242D] dark:bg-[#13171D] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-[#F0F3F7]">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8C96A5]">{subtitle}</p>
        </div>
        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${statusDisplay.bg} ${statusDisplay.color}`}
        >
          {statusDisplay.icon}
          <span>{statusDisplay.label}</span>
        </div>
      </div>

      {/* Estado actual y credenciales enmascaradas guardadas */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-[#222933] dark:bg-[#0E1217]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-slate-600 dark:text-[#98A2B3]">
            Credencial guardada actualmente
          </span>
          {lastCheckedAt && (
            <span className="font-mono text-[11px] text-slate-500 dark:text-[#7B8494]">
              Última revisión: {formatDateTime(lastCheckedAt)}
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs text-slate-800 dark:text-[#CBD5E1]">
          <span>Key: ••••••••{profile.keyLast4 || '----'}</span>
          <span>Secret: ••••••••{profile.secretLast4 || '----'}</span>
          {typeof detectedBalance === 'number' && (
            <span className="text-[#16C784]">USDT libre: {formatUsdt(detectedBalance)}</span>
          )}
        </div>
        {statusMsg && (
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-[#8C96A5]">
            {statusMsg}
          </p>
        )}
      </div>

      {/* Selector de exchange */}
      <div className="mt-5">
        <label className="block text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
          Exchange
        </label>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {EXCHANGE_LIST.map((ex) => {
            const active = exchange === ex.id;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setExchange(ex.id);
                  setStatus('untested');
                  setStatusMsg('');
                }}
                className={`min-h-[44px] rounded-xl border px-3 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-[#F5A623] bg-[#F5A623]/12 text-[#F5A623]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#CBD5E1] dark:hover:bg-[#1A2029]'
                }`}
              >
                {ex.name}
              </button>
            );
          })}
        </div>
        <p className="mt-2 font-mono text-[11px] text-slate-500 dark:text-[#7B8494]">
          Cuenta: {meta.accountEndpoint} · Precio: {meta.tickerEndpoint}
        </p>
      </div>

      {/* Inputs API Key y API Secret */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
            Nueva API Key
          </span>
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={`Mantener actual (••••${profile.keyLast4 || '----'})`}
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F5A623] focus:outline-none focus:ring-1 focus:ring-[#F5A623] dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
            Nuevo API Secret
          </span>
          <div className="relative mt-1.5">
            <input
              type={showSecret ? 'text' : 'password'}
              autoComplete="new-password"
              spellCheck={false}
              placeholder={`Mantener actual (••••${profile.secretLast4 || '----'})`}
              value={apiSecretInput}
              onChange={(e) => setApiSecretInput(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 pr-12 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F5A623] focus:outline-none focus:ring-1 focus:ring-[#F5A623] dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
            />
            <button
              type="button"
              onClick={() => setShowSecret((prev) => !prev)}
              aria-label={showSecret ? 'Ocultar API Secret' : 'Mostrar API Secret'}
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-[#8C96A5] dark:hover:bg-[#1E242D]"
            >
              {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </label>
      </div>

      {/* Advertencia de seguridad */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Seguridad:</strong> Nunca mostramos ni guardamos el API Secret completo después de guardar — únicamente los últimos 4 caracteres. Usa claves con permisos solo de <strong>Spot</strong> y retiros desactivados. {meta.notes}
        </p>
      </div>

      {/* Botones */}
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={handleTest}
          disabled={testing}
          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-[#2A323E] dark:bg-[#1A2029] dark:text-[#F0F3F7] dark:hover:bg-[#232A35]"
        >
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
          <span>{testing ? 'Probando...' : '1. Probar conexión'}</span>
        </button>

        <button
          type="submit"
          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F5A623] px-4 text-sm font-semibold text-[#0B0E11] transition-colors hover:bg-[#E09412]"
        >
          <Save className="h-4 w-4" />
          <span>2. Guardar</span>
        </button>
      </div>
    </form>
  );
};

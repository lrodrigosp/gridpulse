import {Download, Loader2, RefreshCw, Terminal, Upload} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {formatDateTime} from '../../utils/gridCalculator';
import {Switch} from '../common/Switch';

interface BridgeHealth {
  ok: boolean;
  hasToken?: boolean;
  configUpdatedAt: string | null;
  statusUpdatedAt: string | null;
  botCount: number;
  reportingBots: number;
  pendingCommands: number;
  configPath?: string;
}

interface TermuxBridgeCardProps {
  autoSync: boolean;
  bridgeToken: string;
  onChangeAutoSync: (next: boolean) => void;
  onChangeBridgeToken: (next: string) => void;
  onSyncConfigNow: () => Promise<void>;
  onPullStatusNow: () => Promise<void>;
}

export const TermuxBridgeCard: React.FC<TermuxBridgeCardProps> = ({
  autoSync,
  bridgeToken,
  onChangeAutoSync,
  onChangeBridgeToken,
  onSyncConfigNow,
  onPullStatusNow,
}) => {
  const [health, setHealth] = useState<BridgeHealth | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyPush, setBusyPush] = useState(false);
  const [busyPull, setBusyPull] = useState(false);

  const loadHealth = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (bridgeToken.trim()) {
        headers.Authorization = `Bearer ${bridgeToken.trim()}`;
      }
      const res = await fetch('/api/bridge/health', {headers});
      const data = (await res.json()) as BridgeHealth & {error?: string};
      if (!res.ok || !data.ok) {
        setHealth(null);
        setErrorMsg(data.error || 'No se pudo consultar el estado del puente.');
        return;
      }
      setHealth(data);
      setErrorMsg('');
    } catch {
      setHealth(null);
      setErrorMsg('Servidor local del puente no disponible en este entorno.');
    }
  }, [bridgeToken]);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const handlePush = async () => {
    setBusyPush(true);
    try {
      await onSyncConfigNow();
      await loadHealth();
    } finally {
      setBusyPush(false);
    }
  };

  const handlePull = async () => {
    setBusyPull(true);
    try {
      await onPullStatusNow();
      await loadHealth();
    } finally {
      setBusyPull(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E242D] dark:bg-[#13171D]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#16C784]/15 text-[#16C784]">
            <Terminal className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-[#F0F3F7]">
              Puente Termux (Python)
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-[#8C96A5]">
              Conecta GridPulse con tus bots de Bybit en Python usando{' '}
              <code className="font-mono">bridge_data/bots_config.json</code> (sin API Secrets).
            </p>
          </div>
        </div>
        <Switch
          checked={autoSync}
          onChange={onChangeAutoSync}
          label="Auto-sincronizar cambios con Termux"
        />
      </div>

      {/* Estado del puente */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-[#222933] dark:bg-[#0E1217]">
        {health ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Bots en JSON</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
                {health.botCount}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Reportando</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#16C784]">
                {health.reportingBots}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Comandos pend.</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-[#F0F3F7]">
                {health.pendingCommands}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-[#8C96A5]">Última sync</p>
              <p className="mt-0.5 font-mono text-xs text-slate-700 dark:text-[#CBD5E1]">
                {health.configUpdatedAt ? formatDateTime(health.configUpdatedAt) : 'Sin enviar'}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            {errorMsg || 'Consultando estado del puente...'}
          </p>
        )}
      </div>

      {/* Token opcional en memoria */}
      <label className="mt-4 block">
        <span className="text-xs font-medium text-slate-600 dark:text-[#98A2B3]">
          Token del puente (opcional — solo si definiste BRIDGE_TOKEN en .env)
        </span>
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Dejar vacío en Termux local (127.0.0.1)"
          value={bridgeToken}
          onChange={(e) => onChangeBridgeToken(e.target.value)}
          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 focus:border-[#F5A623] focus:outline-none dark:border-[#262D38] dark:bg-[#0B0E11] dark:text-[#F0F3F7]"
        />
      </label>

      {/* Acciones */}
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          disabled={busyPush}
          onClick={handlePush}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F5A623] px-4 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412] disabled:opacity-60"
        >
          {busyPush ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          <span>Sincronizar configuración</span>
        </button>

        <button
          type="button"
          disabled={busyPull}
          onClick={handlePull}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-[#2A323E] dark:bg-[#1A2029] dark:text-[#F0F3F7]"
        >
          {busyPull ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span>Traer estado de Termux</span>
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-[#1E242D]">
        <span className="text-xs text-slate-500 dark:text-[#8C96A5]">
          Auto-sincronización: {autoSync ? 'Activa' : 'Pausada'} · Solo librería estándar de Python
        </span>
        <a
          href="/api/bridge/download-python"
          download="gridpulse_bridge.py"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-[#262D38] dark:text-[#F0F3F7] dark:hover:bg-[#1A2029]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Descargar gridpulse_bridge.py</span>
        </a>
      </div>
    </section>
  );
};

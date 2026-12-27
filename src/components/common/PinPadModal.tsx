import {Delete, Lock, ShieldCheck, X} from 'lucide-react';
import React, {useState} from 'react';

interface PinPadModalProps {
  open: boolean;
  mode: 'unlock' | 'setup';
  title?: string;
  subtitle?: string;
  onVerify?: (pin: string) => Promise<boolean>;
  onSetupComplete?: (pin: string) => Promise<void>;
  onCancel?: () => void;
  fullscreen?: boolean;
}

export const PinPadModal: React.FC<PinPadModalProps> = ({
  open,
  mode,
  title,
  subtitle,
  onVerify,
  onSetupComplete,
  onCancel,
  fullscreen = false,
}) => {
  const [digits, setDigits] = useState('');
  const [confirmFirstPin, setConfirmFirstPin] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const heading =
    title ||
    (mode === 'unlock'
      ? 'Ingresa tu PIN'
      : confirmFirstPin
        ? 'Confirma tu PIN'
        : 'Crea un PIN de 4 dígitos');

  const desc =
    subtitle ||
    (mode === 'unlock'
      ? 'Esta sección está protegida por código de seguridad.'
      : confirmFirstPin
        ? 'Repite el mismo PIN para guardarlo de forma cifrada.'
        : 'Se usará para proteger la sección API y el acceso al panel.');

  const handleDigit = async (digit: string) => {
    if (busy || digits.length >= 4) return;
    setError('');
    const next = digits + digit;
    setDigits(next);

    if (next.length === 4) {
      if (mode === 'unlock' && onVerify) {
        setBusy(true);
        const ok = await onVerify(next);
        setBusy(false);
        if (ok) {
          setDigits('');
          setError('');
        } else {
          setError('PIN incorrecto. Intenta nuevamente.');
          setDigits('');
        }
      } else if (mode === 'setup' && onSetupComplete) {
        if (!confirmFirstPin) {
          setConfirmFirstPin(next);
          setDigits('');
        } else if (confirmFirstPin !== next) {
          setError('Los PIN no coinciden. Empieza de nuevo.');
          setConfirmFirstPin(null);
          setDigits('');
        } else {
          setBusy(true);
          await onSetupComplete(next);
          setBusy(false);
          setConfirmFirstPin(null);
          setDigits('');
        }
      }
    }
  };

  const handleDelete = () => {
    setError('');
    setDigits((prev) => prev.slice(0, -1));
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
        fullscreen
          ? 'bg-[#F4F6F9] dark:bg-[#0B0E11]'
          : 'bg-black/75 backdrop-blur-sm'
      }`}
    >
      <div className="w-full max-w-xs rounded-3xl border border-slate-200 bg-white p-6 dark:border-[#262D38] dark:bg-[#13171D]">
        <div className="flex items-start justify-between">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5A623]/15 text-[#F5A623]">
            {mode === 'unlock' ? <Lock className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>
          {onCancel && !fullscreen && (
            <button
              type="button"
              onClick={() => {
                setDigits('');
                setConfirmFirstPin(null);
                setError('');
                onCancel();
              }}
              aria-label="Cancelar"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E242D]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-[#F0F3F7]">{heading}</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-[#8C96A5]">{desc}</p>

        {/* Indicadores de 4 dígitos */}
        <div className="my-6 flex items-center justify-center gap-4">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rounded-full transition-colors ${
                i < digits.length
                  ? 'bg-[#F5A623]'
                  : 'bg-slate-200 dark:bg-[#262D38]'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="mb-4 text-center text-xs font-medium text-[#EA3943]">{error}</p>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              disabled={busy}
              onClick={() => handleDigit(k)}
              className="flex min-h-[54px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 font-mono text-xl font-semibold text-slate-900 transition-transform active:scale-95 hover:bg-slate-100 dark:border-[#222933] dark:bg-[#1A2029] dark:text-[#F0F3F7] dark:hover:bg-[#222A35]"
            >
              {k}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigit('0')}
            className="flex min-h-[54px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 font-mono text-xl font-semibold text-slate-900 transition-transform active:scale-95 hover:bg-slate-100 dark:border-[#222933] dark:bg-[#1A2029] dark:text-[#F0F3F7] dark:hover:bg-[#222A35]"
          >
            0
          </button>
          <button
            type="button"
            disabled={busy || digits.length === 0}
            onClick={handleDelete}
            aria-label="Borrar dígito"
            className="flex min-h-[54px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-700 transition-transform active:scale-95 hover:bg-slate-100 disabled:opacity-40 dark:border-[#222933] dark:bg-[#1A2029] dark:text-[#A4AEBC] dark:hover:bg-[#222A35]"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

import {Download, X} from 'lucide-react';
import React, {useState} from 'react';
import {usePWAInstall} from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5A623] font-semibold text-[#0B0E11] transition-colors hover:bg-[#E09412] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A623] whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Instalar app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#2A323E] bg-white dark:bg-[#13171D] font-medium text-slate-800 dark:text-[#F0F3F7] transition-colors hover:bg-slate-50 dark:hover:bg-[#1A2029] whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 text-sm'
          }`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>Instalar en iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-[#262D38] bg-white dark:bg-[#13171D] p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-[#F0F3F7]">
                  Instalar en iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar"
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1E242D]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-slate-600 dark:text-[#A4AEBC]">
                <li>1. Toca el botón <strong className="text-slate-900 dark:text-[#F0F3F7]">Compartir</strong> en la barra inferior de Safari.</li>
                <li>2. Desliza hacia abajo y elige <strong className="text-slate-900 dark:text-[#F0F3F7]">Agregar a inicio</strong>.</li>
                <li>3. Confirma con <strong className="text-slate-900 dark:text-[#F0F3F7]">Agregar</strong> para abrirla como app.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 min-h-[44px] w-full rounded-xl bg-[#F5A623] px-4 text-sm font-semibold text-[#0B0E11] hover:bg-[#E09412]"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

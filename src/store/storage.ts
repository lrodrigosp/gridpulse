import {createInitialState} from '../data/demoData';
import type {PersistedState} from '../types/trading';

const STORAGE_KEY = 'gridpulse_state_v1';

export function loadState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || !Array.isArray(parsed.bots) || !parsed.settings) {
      return createInitialState();
    }
    const fallback = createInitialState();
    return {
      version: 1,
      bots: parsed.bots,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      trades: Array.isArray(parsed.trades) ? parsed.trades : [],
      settings: {
        ...fallback.settings,
        ...parsed.settings,
        sharedApi: {...fallback.settings.sharedApi, ...parsed.settings.sharedApi},
        telegram: {
          ...fallback.settings.telegram,
          ...parsed.settings.telegram,
          alerts: {
            ...fallback.settings.telegram.alerts,
            ...parsed.settings.telegram?.alerts,
          },
          scheduledReports: {
            ...fallback.settings.telegram.scheduledReports,
            ...parsed.settings.telegram?.scheduledReports,
          },
        },
        pin: {
          ...fallback.settings.pin,
          ...parsed.settings.pin,
        },
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Evita bloquear la UI si el almacenamiento del navegador está lleno
  }
}

export function clearState(): PersistedState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignorar error de almacenamiento
  }
  return createInitialState();
}

export function buildSafeBackupJson(state: PersistedState): string {
  const safeClone: PersistedState = {
    ...state,
    settings: {
      ...state.settings,
      pin: {
        enabled: false,
        requireOnAppOpen: false,
        requireOnApiSection: state.settings.pin.requireOnApiSection,
      },
    },
  };
  return JSON.stringify(safeClone, null, 2);
}

import type {
  CalculatedGridLevel,
  GridCalculationResult,
  GridGroupConfig,
  GridSpacingMode,
  GridValidationIssue,
  GroupCalculationSummary,
} from '../types/trading';

/** Determina la cantidad de decimales adecuada según la magnitud del precio cripto */
export function getPriceDecimals(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 2;
  if (price >= 10000) return 2;
  if (price >= 100) return 2;
  if (price >= 10) return 3;
  if (price >= 1) return 4;
  if (price >= 0.01) return 5;
  if (price >= 0.0001) return 7;
  return 8;
}

export function formatPrice(price: number): string {
  if (!Number.isFinite(price)) return '0.00';
  const decimals = getPriceDecimals(price);
  return price.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatUsdt(value: number, showSign = false): string {
  if (!Number.isFinite(value)) return '0,00';
  const formatted = Math.abs(value).toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (showSign) {
    if (value > 0) return `+$${formatted}`;
    if (value < 0) return `-$${formatted}`;
    return `$${formatted}`;
  }
  return value < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatPercent(value: number, showSign = false): string {
  if (!Number.isFinite(value)) return '0,00%';
  const formatted = Math.abs(value).toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (showSign) {
    if (value > 0) return `+${formatted}%`;
    if (value < 0) return `-${formatted}%`;
    return `${formatted}%`;
  }
  return `${value < 0 ? '-' : ''}${formatted}%`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface CalculateGridsParams {
  referencePrice: number;
  groups: [GridGroupConfig, GridGroupConfig, GridGroupConfig];
  feePercent: number;
  spacingMode: GridSpacingMode;
  maxGridsPerBot: number;
  minCapitalPerGridUsdt: number;
  maxCapitalUsdt: number;
}

/**
 * Calcula los precios encadenados de los 3 grupos de grillas:
 * - Grupo 1 parte desde el precio actual del mercado hacia abajo.
 * - Grupo 2 continúa exactamente hacia abajo desde la grilla más baja del Grupo 1.
 * - Grupo 3 continúa exactamente hacia abajo desde la grilla más baja del Grupo 2.
 */
export function calculateChainedGrids(params: CalculateGridsParams): GridCalculationResult {
  const {
    referencePrice,
    groups,
    feePercent,
    spacingMode,
    maxGridsPerBot,
    minCapitalPerGridUsdt,
    maxCapitalUsdt,
  } = params;

  const issues: GridValidationIssue[] = [];
  const levels: CalculatedGridLevel[] = [];
  const groupSummaries: GroupCalculationSummary[] = [];

  if (!Number.isFinite(referencePrice) || referencePrice <= 0) {
    issues.push({
      field: 'referencePrice',
      severity: 'error',
      message: 'El precio actual de referencia debe ser mayor que 0.',
    });
  }

  let anchorPrice = referencePrice > 0 ? referencePrice : 0;
  let globalIndex = 1;
  let totalGrids = 0;
  let activeGrids = 0;
  let totalCapitalUsdt = 0;
  let activeCapitalUsdt = 0;

  for (const group of groups) {
    const count = Math.floor(Number(group.gridCount) || 0);
    const stepPct = Number(group.stepPercent);
    const invUsdt = Number(group.investmentPerGridUsdt);

    if (count < 0 || !Number.isFinite(group.gridCount)) {
      issues.push({
        groupId: group.id,
        field: 'gridCount',
        severity: 'error',
        message: `Grupo ${group.id}: la cantidad de grillas no puede ser negativa.`,
      });
    } else if (group.enabled && count === 0) {
      issues.push({
        groupId: group.id,
        field: 'gridCount',
        severity: 'warning',
        message: `Grupo ${group.id} está ON pero tiene 0 grillas configuradas.`,
      });
    }

    if (!Number.isFinite(stepPct) || stepPct <= 0) {
      issues.push({
        groupId: group.id,
        field: 'stepPercent',
        severity: 'error',
        message: `Grupo ${group.id}: el porcentaje debe ser mayor que 0%.`,
      });
    } else if (stepPct < feePercent * 2) {
      issues.push({
        groupId: group.id,
        field: 'stepPercent',
        severity: 'warning',
        message: `Grupo ${group.id}: el paso (${stepPct}%) es menor al doble de la comisión estimada (${(feePercent * 2).toFixed(2)}%).`,
      });
    } else if (stepPct >= 50) {
      issues.push({
        groupId: group.id,
        field: 'stepPercent',
        severity: 'warning',
        message: `Grupo ${group.id}: un porcentaje tan alto (${stepPct}%) alejará demasiado los niveles.`,
      });
    }

    if (!Number.isFinite(invUsdt) || invUsdt < 0) {
      issues.push({
        groupId: group.id,
        field: 'investmentPerGridUsdt',
        severity: 'error',
        message: `Grupo ${group.id}: el capital por grilla no puede ser negativo.`,
      });
    } else if (count > 0 && invUsdt < minCapitalPerGridUsdt) {
      issues.push({
        groupId: group.id,
        field: 'investmentPerGridUsdt',
        severity: 'error',
        message: `Grupo ${group.id}: inversión mínima recomendada de ${formatUsdt(minCapitalPerGridUsdt)} por grilla.`,
      });
    }

    const safeCount = Math.max(0, Math.min(count, maxGridsPerBot));
    const safeStep = Number.isFinite(stepPct) && stepPct > 0 && stepPct < 95 ? stepPct : 0;
    const safeInv = Number.isFinite(invUsdt) && invUsdt > 0 ? invUsdt : 0;

    let highestBuy = 0;
    let lowestBuy = 0;
    let highestSell = 0;

    // Paso fijo si el usuario elige modo aritmético (calculado sobre el ancla de este grupo)
    const arithmeticDelta = anchorPrice * (safeStep / 100);

    for (let i = 1; i <= safeCount; i++) {
      let buyPrice = 0;
      let sellPrice = 0;

      if (anchorPrice > 0 && safeStep > 0) {
        if (spacingMode === 'compound') {
          buyPrice = anchorPrice * (1 - safeStep / 100);
          sellPrice = buyPrice * (1 + safeStep / 100);
        } else {
          buyPrice = Math.max(0, anchorPrice - arithmeticDelta);
          sellPrice = buyPrice + arithmeticDelta;
        }
      }

      if (buyPrice <= 0) {
        issues.push({
          groupId: group.id,
          field: 'gridCount',
          severity: 'warning',
          message: `Grupo ${group.id}: con ${safeStep}% y modo aritmético los precios llegarían a 0 antes de completar las grillas.`,
        });
        break;
      }

      const estimatedQty = safeInv > 0 ? safeInv / buyPrice : 0;
      const grossProfit = estimatedQty * (sellPrice - buyPrice);
      const buyFee = safeInv * (feePercent / 100);
      const sellFee = estimatedQty * sellPrice * (feePercent / 100);
      const estimatedProfitUsdt = grossProfit - buyFee - sellFee;
      const distanceFromMarketPercent =
        referencePrice > 0 ? ((buyPrice - referencePrice) / referencePrice) * 100 : 0;

      if (i === 1) {
        highestBuy = buyPrice;
        highestSell = sellPrice;
      }
      lowestBuy = buyPrice;
      anchorPrice = buyPrice; // El siguiente nivel (o grupo) encadena desde aquí

      levels.push({
        globalIndex,
        groupIndex: i,
        groupId: group.id,
        groupEnabled: group.enabled,
        buyPrice,
        sellPrice,
        investmentUsdt: safeInv,
        estimatedQty,
        stepPercent: safeStep,
        distanceFromMarketPercent,
        estimatedProfitUsdt,
      });

      globalIndex += 1;
    }

    const groupTotal = safeCount * safeInv;
    totalGrids += count;
    totalCapitalUsdt += groupTotal;
    if (group.enabled) {
      activeGrids += count;
      activeCapitalUsdt += groupTotal;
    }

    groupSummaries.push({
      groupId: group.id,
      enabled: group.enabled,
      gridCount: count,
      stepPercent: Number.isFinite(stepPct) ? stepPct : 0,
      investmentPerGridUsdt: Number.isFinite(invUsdt) ? invUsdt : 0,
      totalCapitalUsdt: groupTotal,
      highestBuyPrice: highestBuy,
      lowestBuyPrice: lowestBuy,
      highestSellPrice: highestSell,
      dropFromMarketPercent:
        referencePrice > 0 && lowestBuy > 0 ? ((lowestBuy - referencePrice) / referencePrice) * 100 : 0,
    });
  }

  if (totalGrids > maxGridsPerBot) {
    issues.push({
      field: 'totalGrids',
      severity: 'error',
      message: `El total de grillas (${totalGrids}) supera el máximo permitido (${maxGridsPerBot}).`,
    });
  }

  if (maxCapitalUsdt > 0 && activeCapitalUsdt > maxCapitalUsdt) {
    issues.push({
      field: 'maxCapitalUsdt',
      severity: 'warning',
      message: `El capital de los grupos activos (${formatUsdt(activeCapitalUsdt)}) supera el límite del bot (${formatUsdt(maxCapitalUsdt)}).`,
    });
  }

  const lowestOverallPrice = levels.length > 0 ? levels[levels.length - 1].buyPrice : referencePrice;
  const maxDrawdownPercent =
    referencePrice > 0 && levels.length > 0
      ? ((lowestOverallPrice - referencePrice) / referencePrice) * 100
      : 0;

  return {
    levels,
    groups: groupSummaries as [GroupCalculationSummary, GroupCalculationSummary, GroupCalculationSummary],
    totalGrids,
    activeGrids,
    totalCapitalUsdt,
    activeCapitalUsdt,
    lowestOverallPrice,
    maxDrawdownPercent,
    issues,
    isValid: !issues.some((i) => i.severity === 'error'),
  };
}

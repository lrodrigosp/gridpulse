import React, {useMemo} from 'react';
import {
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {CalculatedGridLevel} from '../../types/trading';
import {formatPrice} from '../../utils/gridCalculator';

interface GridLadderChartProps {
  priceHistory: Array<{time: string; price: number}>;
  currentPrice: number;
  levels: CalculatedGridLevel[];
  height?: number;
}

const GROUP_STROKE: Record<1 | 2 | 3, string> = {
  1: '#16C784',
  2: '#F5A623',
  3: '#38BDF8',
};

export const GridLadderChart: React.FC<GridLadderChartProps> = ({
  priceHistory,
  currentPrice,
  levels,
  height = 280,
}) => {
  // Evita saturar el lienzo si el usuario configura 100+ grillas
  const sampledLevels = useMemo(() => {
    if (levels.length <= 24) return levels;
    const step = Math.ceil(levels.length / 24);
    return levels.filter((_, idx) => idx % step === 0 || idx === levels.length - 1);
  }, [levels]);

  const domain = useMemo<[number, number]>(() => {
    const prices = priceHistory.map((p) => p.price);
    const levelPrices = levels.map((l) => l.buyPrice);
    const all = [...prices, currentPrice, ...levelPrices].filter((n) => Number.isFinite(n) && n > 0);
    if (all.length === 0) return [0, 100];
    const min = Math.min(...all);
    const max = Math.max(...all);
    const pad = (max - min) * 0.08 || currentPrice * 0.02;
    return [Math.max(0, min - pad), max + pad];
  }, [priceHistory, currentPrice, levels]);

  return (
    <div className="w-full" style={{height}}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={priceHistory} margin={{top: 12, right: 12, left: 0, bottom: 4}}>
          <XAxis
            dataKey="time"
            tick={{fill: '#8C96A5', fontSize: 11}}
            axisLine={{stroke: '#262D38'}}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            domain={domain}
            orientation="right"
            tickFormatter={(v) => formatPrice(Number(v))}
            tick={{fill: '#8C96A5', fontSize: 11, fontFamily: 'JetBrains Mono'}}
            axisLine={false}
            tickLine={false}
            width={78}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#13171D',
              borderColor: '#262D38',
              borderRadius: 12,
              fontSize: 12,
              color: '#F0F3F7',
            }}
            formatter={(value: unknown) => [formatPrice(Number(value)), 'Precio']}
          />

          {/* Líneas de los 3 grupos de grillas */}
          {sampledLevels.map((lvl) => (
            <ReferenceLine
              key={lvl.globalIndex}
              y={lvl.buyPrice}
              stroke={GROUP_STROKE[lvl.groupId]}
              strokeOpacity={lvl.groupEnabled ? 0.5 : 0.22}
              strokeDasharray={lvl.groupEnabled ? '3 3' : '2 6'}
              strokeWidth={1}
            />
          ))}

          {/* Precio actual del mercado */}
          <ReferenceLine
            y={currentPrice}
            stroke="#F5A623"
            strokeWidth={1.5}
            label={{
              value: 'Mercado',
              position: 'insideTopLeft',
              fill: '#F5A623',
              fontSize: 11,
            }}
          />

          <Line
            type="monotone"
            dataKey="price"
            stroke="#F0F3F7"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

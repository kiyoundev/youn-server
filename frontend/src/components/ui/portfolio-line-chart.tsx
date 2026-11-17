"use client";

import { useEffect, useState } from "react";
import { CartesianGrid, Label, Line, LineChart, ReferenceDot, ReferenceLine, XAxis, YAxis, type MouseHandlerDataParam } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";

export interface PortfolioChartPoint {
  date: string;
  value: number;
}

interface PortfolioLineChartProps<T extends PortfolioChartPoint = PortfolioChartPoint> {
  data: T[];
  /** Total deployed investment balance (cost basis) — dashed reference line, and the up/down threshold for the line color. */
  investedAmount?: number;
  height?: number;
  className?: string;
  /** Fires with the hovered point (or null on mouse-leave) so the page can update the value/change header.
   * Typed as T, not just {date, value} — callers can pass a richer point type (e.g. portfolio's own
   * PortfolioHistoryPoint) and get it back verbatim on hover, not just the two fields this component itself reads. */
  onHoverChange?: (point: T | null) => void;
}

const SUCCESS = "var(--status-success)";
const ERROR = "var(--status-error)";

const chartConfig = {
  value: { label: "Value" },
} satisfies ChartConfig;

interface ReferenceValueLabelProps {
  viewBox?: { x: number; y: number; width: number; height: number };
  value: number;
}

function ReferenceValueLabel({ viewBox, value }: ReferenceValueLabelProps) {
  if (!viewBox) return null;
  const text = `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  const width = text.length * 6.5 + 12;
  const height = 18;
  const x = viewBox.x + viewBox.width - width / 2;
  const y = viewBox.y - height / 2;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={height / 2} fill="var(--popover)" stroke="var(--border)" strokeWidth={1} />
      <text x={x + width / 2} y={y + height / 2 + 4} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
        {text}
      </text>
    </g>
  );
}

/** "Jul 31, 2026 12:05 PM" for intraday points, "12:05 PM" when every point
 * in the series falls on the same calendar day (1D — the date would just
 * repeat on every hover), "Jul 31, 2026" for daily+ points. */
function formatHoverLabel(dateStr: string, omitDate: boolean): string {
  // Backend intraday timestamps are space-separated ("2026-11-10 09:30:00-05:00",
  // Python's default str(datetime)), never "T" — a plain date has no space at
  // all. Checking for "T" here always missed, appending a bogus "T00:00:00"
  // onto an already-complete timestamp and producing an Invalid Date.
  const hasTime = dateStr.includes(" ");
  const d = new Date(hasTime ? dateStr : `${dateStr}T00:00:00`);
  const timePart = hasTime ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null;
  if (hasTime && omitDate) return timePart as string;
  const datePart = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return timePart ? `${datePart} ${timePart}` : datePart;
}

function PortfolioLineChart<T extends PortfolioChartPoint>({
  data,
  investedAmount,
  height = 120,
  className,
  onHoverChange,
}: PortfolioLineChartProps<T>) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  useEffect(() => {
    onHoverChange?.(hoverIndex !== null ? (data[hoverIndex] ?? null) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoverIndex]);

  const values = data.map((d) => d.value);
  if (investedAmount !== undefined) values.push(investedAmount);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const paddedMin = rawMin - (rawMin > 0 ? rawMin * 0.02 : 0);
  const paddedMax = rawMax + rawMax * 0.02;
  const tickCount = 5;
  const ticks = Array.from({ length: tickCount }, (_, i) => paddedMin + ((paddedMax - paddedMin) * i) / (tickCount - 1));

  const marginTop = 24;
  const marginBottom = 4;
  const plotHeight = height - marginTop - marginBottom;
  const horizontalPoints = Array.from({ length: tickCount }, (_, i) => marginTop + (plotHeight * i) / (tickCount - 1));

  const colorAt = (value: number) => (investedAmount !== undefined ? (value >= investedAmount ? SUCCESS : ERROR) : SUCCESS);

  const hoverPoint = hoverIndex !== null ? data[hoverIndex] : undefined;
  const activePoint = hoverPoint ?? data[data.length - 1];
  const lineColor = activePoint ? colorAt(activePoint.value) : SUCCESS;
  const hoverFraction = hoverIndex !== null && data.length > 1 ? hoverIndex / (data.length - 1) : null;
  const gradientId = "portfolioLineHoverGradient";
  // True for 1D (the only range this chart ever gets intraday timestamps
  // for — 1W's own points are daily/collapsed, see portfolio_history.py) —
  // checked from the data itself rather than assumed, so a hover label never
  // silently drops the date on a series that actually spans multiple days.
  const allSameDay = data.length > 0 && data.every((d) => d.date.slice(0, 10) === data[0].date.slice(0, 10));

  return (
    <ChartContainer config={chartConfig} className={className} style={{ height, width: "100%" }} data-slot="portfolio-line-chart">
      <LineChart
        data={data}
        margin={{ top: marginTop, right: investedAmount !== undefined ? 56 : 12, bottom: marginBottom, left: 12 }}
        onMouseMove={(state: MouseHandlerDataParam) => {
          if (state?.isTooltipActive && state.activeTooltipIndex !== null && state.activeTooltipIndex !== undefined) {
            const index = Number(state.activeTooltipIndex);
            if (!Number.isNaN(index)) setHoverIndex(index);
          }
        }}
        onMouseLeave={() => setHoverIndex(null)}
      >
        {hoverFraction !== null && (
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
              <stop offset={hoverFraction} stopColor={lineColor} stopOpacity={1} />
              <stop offset={hoverFraction} stopColor={lineColor} stopOpacity={0.35} />
            </linearGradient>
          </defs>
        )}
        <CartesianGrid vertical={false} horizontalPoints={horizontalPoints} />
        <XAxis dataKey="date" hide />
        <YAxis domain={[paddedMin, paddedMax]} ticks={ticks} hide />
        {investedAmount !== undefined && (
          <ReferenceLine
            y={investedAmount}
            stroke="var(--muted-foreground)"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            label={<ReferenceValueLabel value={investedAmount} />}
          />
        )}
        {hoverPoint && (
          <ReferenceLine
            x={hoverPoint.date}
            stroke="var(--muted-foreground)"
            strokeWidth={1}
            label={
              <Label
                value={formatHoverLabel(hoverPoint.date, allSameDay)}
                position="top"
                fill="var(--foreground)"
                fontSize={12}
                // recharts always centers a "top" label on the line (textAnchor:
                // "middle"), which clips against the chart's 12px margin near
                // either edge. An explicit textAnchor overrides that default
                // without moving x — "start"/"end" grow the text only into the
                // plot area, never past the margin.
                textAnchor={hoverIndex === 0 ? "start" : hoverIndex === data.length - 1 ? "end" : "middle"}
              />
            }
          />
        )}
        {hoverPoint && <ReferenceDot x={hoverPoint.date} y={hoverPoint.value} r={4} fill={colorAt(hoverPoint.value)} stroke="none" />}
        <ChartTooltip content={() => null} />
        <Line
          type="monotone"
          dataKey="value"
          stroke={hoverFraction !== null ? `url(#${gradientId})` : lineColor}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}

export { PortfolioLineChart };

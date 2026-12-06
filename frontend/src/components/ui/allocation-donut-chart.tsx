"use client";

import * as React from "react";
import { Cell, Pie, PieChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

interface AllocationSlice {
  category: string;
  value: number;
  /** Overrides the chart-level `thickness` for this slice only. */
  thickness?: number;
}

interface AllocationDonutChartProps {
  data: AllocationSlice[];
  height?: number;
  className?: string;
  /** Ring thickness as a percentage of the outer radius (0–100). */
  thickness?: number;
  /** Corner rounding on each slice's arc ends. */
  cornerRadius?: number;
  /** Gap between adjacent slices, in degrees. */
  gapAngle?: number;
  /** Minimum rendered angle for any nonzero slice, in degrees — keeps a tiny
   * real share (e.g. <1% cash) visible instead of disappearing into the gap.
   * Must stay above ~2 * asin(cornerRadius-clamped-to-bandWidth/2 / outerRadius)
   * in degrees, or recharts silently drops rounding for that slice and renders
   * a flat-edged sector instead (see recharts' Sector.js getSectorWithCorner —
   * outerArcAngle < 0 falls back to the unrounded path). At this component's
   * current thickness/cornerRadius defaults that threshold is ~12.8°. */
  minAngle?: number;
  /** Formats the value cell of the hovered slice's tooltip row (e.g. "$1,234.56 · 42%"). The swatch + category label are rendered by this component itself — same row shape as product-price-chart.tsx's tooltip. */
  formatValue?: (value: number) => React.ReactNode;
}

// Same reasoning as product-price-chart.tsx's seriesKey — CSS custom-property
// names can't safely contain arbitrary characters, so the config/CSS-facing
// key stays separate from the category name used for display.
const categoryKey = (category: string) => category.replace(/[^a-zA-Z0-9_-]/g, "_");

function AllocationDonutChart({
  data,
  height = 150,
  className,
  thickness = 20,
  cornerRadius = 100,
  gapAngle = 6,
  minAngle = 16,
  formatValue,
}: AllocationDonutChartProps) {
  const chartConfig = data.reduce((config, slice, i) => {
    config[categoryKey(slice.category)] = {
      label: slice.category,
      color: `var(--chart-${(i % 5) + 1})`,
    };
    return config;
  }, {} as ChartConfig);

  // Recharts' <Pie> only accepts one shared inner/outer radius for every
  // slice it renders — there's no per-Cell radius override. To vary
  // thickness per slice, render one <Pie> pass per distinct thickness,
  // each using the FULL data array (so angle proportions/positions stay
  // identical across passes) but only that pass's own slices get a real
  // color; every other slice is invisible (transparent + pointer-events
  // none, so it can't steal hover from the real slice under/over it).
  const thicknessTiers = Array.from(new Set(data.map((slice) => slice.thickness ?? thickness)));

  return (
    <ChartContainer config={chartConfig} className={className} style={{ height, width: "100%" }}>
      <PieChart>
        <ChartTooltip
          // allowEscapeViewBox: the chart's own box is only ~150x150 —
          // recharts' default clamp would otherwise force the tooltip to
          // render inside it, on top of the center Growth Rate text.
          // position: pin it to a fixed top-right spot outside the ring
          // (not cursor-following), clear of center no matter which slice
          // is hovered. x === height assumes a square chart — true for
          // every current caller (always rendered inside a w-[150px] box).
          allowEscapeViewBox={{ x: true, y: true }}
          position={{ x: height, y: 0 }}
          content={
            <ChartTooltipContent
              className="min-w-56"
              hideLabel
              // Mirrors product-price-chart.tsx's tooltip row exactly (same
              // swatch size/shape, same fonts) — formatter replaces the
              // *entire* row (chart.tsx), so the swatch + label are rebuilt
              // here; only the value cell's formatting is left to the caller.
              formatter={(value, name, item) => {
                const indicatorColor = item.payload?.fill ?? item.color;
                return (
                  <>
                    <div
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px] border-(--color-border) bg-(--color-bg)"
                      style={
                        {
                          "--color-bg": indicatorColor,
                          "--color-border": indicatorColor,
                        } as React.CSSProperties
                      }
                    />
                    <div className="flex flex-1 items-center justify-between leading-none">
                      <span className="text-muted-foreground">{name}</span>
                      <span className="font-mono font-medium text-foreground tabular-nums">
                        {formatValue ? formatValue(Number(value)) : Number(value).toLocaleString()}
                      </span>
                    </div>
                  </>
                );
              }}
            />
          }
        />
        {thicknessTiers.map((tier) => (
          <Pie
            key={tier}
            data={data}
            dataKey="value"
            nameKey="category"
            innerRadius={`${100 - tier}%`}
            outerRadius="100%"
            cornerRadius={cornerRadius}
            paddingAngle={gapAngle}
            minAngle={minAngle}
            strokeWidth={0}
            isAnimationActive={false}
          >
            {data.map((slice) => {
              const belongsToTier = (slice.thickness ?? thickness) === tier;
              return (
                <Cell
                  key={slice.category}
                  fill={belongsToTier ? `var(--color-${categoryKey(slice.category)})` : "transparent"}
                  style={belongsToTier ? undefined : { pointerEvents: "none" }}
                />
              );
            })}
          </Pie>
        ))}
      </PieChart>
    </ChartContainer>
  );
}

export { AllocationDonutChart };

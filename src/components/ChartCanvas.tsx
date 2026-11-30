import { useEffect, useRef } from 'react';
import {
  Chart,
  registerables,
  type ChartConfiguration,
} from 'chart.js';

Chart.register(...registerables);

interface ChartCanvasProps {
  config: ChartConfiguration;
  isDark: boolean;
  heightClass?: string;
  ariaLabel: string;
}

export function ChartCanvas({
  config,
  isDark,
  heightClass = 'h-72',
  ariaLabel,
}: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const textColor = isDark ? '#94A3B8' : '#475569';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.08)';
    const tooltipBg = '#0A0A0A';

    const baseOptions = (config.options ?? {}) as Record<string, unknown>;
    const basePlugins = (baseOptions.plugins ?? {}) as Record<string, unknown>;
    const baseLegend = (basePlugins.legend ?? {}) as Record<string, unknown>;
    const baseLegendLabels = (baseLegend.labels ?? {}) as Record<string, unknown>;
    const baseTooltip = (basePlugins.tooltip ?? {}) as Record<string, unknown>;

    const mergedOptions: Record<string, unknown> = {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 240,
      },
      ...baseOptions,
      plugins: {
        ...basePlugins,
        legend: {
          ...baseLegend,
          labels: {
            color: textColor,
            font: {
              family: '"Outfit", ui-sans-serif, system-ui, sans-serif',
              size: 12,
            },
            boxWidth: 10,
            boxHeight: 10,
            usePointStyle: true,
            ...baseLegendLabels,
          },
        },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: '#F8FAFC',
          bodyColor: '#94A3B8',
          borderColor: '#222222',
          borderWidth: 1,
          padding: 10,
          titleFont: {
            family: '"Outfit", sans-serif',
            size: 12,
            weight: 'bold',
          },
          bodyFont: {
            family: '"Outfit", ui-sans-serif, system-ui, sans-serif',
            size: 12,
          },
          ...baseTooltip,
        },
      },
    };

    const scales = baseOptions.scales as Record<string, Record<string, unknown>> | undefined;
    if (scales) {
      const themedScales: Record<string, Record<string, unknown>> = {};
      for (const [key, val] of Object.entries(scales)) {
        if (key === 'r') {
          themedScales[key] = {
            ...val,
            grid: { color: gridColor, ...(val.grid as object) },
            angleLines: { color: gridColor, ...(val.angleLines as object) },
            pointLabels: {
              color: textColor,
              font: { family: '"Outfit", ui-sans-serif, system-ui, sans-serif', size: 11 },
              ...(val.pointLabels as object),
            },
            ticks: {
              color: textColor,
              backdropColor: 'transparent',
              font: { family: '"Outfit", ui-sans-serif, system-ui, sans-serif', size: 10 },
              ...(val.ticks as object),
            },
          };
        } else {
          themedScales[key] = {
            ...val,
            grid: { color: gridColor, ...(val.grid as object) },
            ticks: {
              color: textColor,
              font: { family: '"Outfit", ui-sans-serif, system-ui, sans-serif', size: 11 },
              ...(val.ticks as object),
            },
          };
        }
      }
      mergedOptions.scales = themedScales;
    }

    chartRef.current = new Chart(canvas, {
      ...config,
      options: mergedOptions as ChartConfiguration['options'],
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [config, isDark]);

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} aria-label={ariaLabel} role="img" />
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, BarChart3, Layers3, TrendingUp, Users } from "lucide-react";
import PngExportButton from "@/components/PngExportButton";
import ClearFiltersButton from "@/components/ClearFiltersButton";
import type { Trip } from "@/lib/types";
import { countBy, dailySeries, stackedByLetraTurno } from "@/lib/analytics";

type Props = { trips: Trip[] };

const TURNO_ORDER = ["06X12", "12X18", "18X00", "00X06"];

const CHART_COLORS = {
  light: {
    grid: "#eef2f7",
    axis: "#64748b",
    label: "#475569",
    strong: "#0f172a",
    tooltipBg: "#ffffff",
    tooltipBorder: "#e2e8f0",
    tooltipShadow: "0 12px 32px rgba(15, 23, 42, 0.10)",
    cursor: "rgba(99, 102, 241, 0.06)",
    barFrom: "#6366f1",
    barTo: "#818cf8",
    primary: "#6366f1",
    secondary: "#0ea5e9",
    average: "#f59e0b",
    series: ["#6366f1", "#0ea5e9", "#f59e0b", "#10b981", "#a855f7", "#f43f5e", "#14b8a6"],
  },
  dark: {
    grid: "#273449",
    axis: "#94a3b8",
    label: "#cbd5e1",
    strong: "#f8fafc",
    tooltipBg: "#111a2b",
    tooltipBorder: "#334155",
    tooltipShadow: "0 12px 32px rgba(0, 0, 0, 0.35)",
    cursor: "rgba(129, 140, 248, 0.12)",
    barFrom: "#818cf8",
    barTo: "#38bdf8",
    primary: "#818cf8",
    secondary: "#38bdf8",
    average: "#fbbf24",
    series: ["#818cf8", "#38bdf8", "#fbbf24", "#34d399", "#c084fc", "#fb7185", "#2dd4bf"],
  },
} as const;

function useChartTheme() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.theme === "dark");
    sync();
    window.addEventListener("themechange", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("themechange", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return dark ? CHART_COLORS.dark : CHART_COLORS.light;
}

function wrapLabel(value: string, maxChars = 12): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];

  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);

  return lines.flatMap((line) =>
    line.length > maxChars ? [line.slice(0, maxChars), line.slice(maxChars)] : [line],
  );
}

function WrappedTick({
  x = 0,
  y = 0,
  payload,
  fill = "#64748b",
}: {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  fill?: string;
}) {
  const lines = wrapLabel(String(payload?.value ?? ""));

  return (
    <text x={x} y={y} dy={14} textAnchor="middle" fontSize={11} fill={fill}>
      {lines.map((line, index) => (
        <tspan key={`${line}-${index}`} x={x} dy={index === 0 ? 0 : 14}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function ChartCard({
  title,
  subtitle,
  icon: Icon,
  action,
  pngName,
  onClear,
  children,
}: {
  title: string;
  subtitle: string;
  icon: typeof Activity;
  action?: React.ReactNode;
  pngName: string;
  onClear?: () => void;
  children: React.ReactNode;
}) {
  const cardRef = useRef<HTMLElement | null>(null);

  return (
    <section ref={cardRef} className="panel">
      <div className="panel-header">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Icon size={16} />
          </span>
          <div>
            <h2 className="panel-title">{title}</h2>
            <p className="panel-subtitle">{subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {action}
          <ClearFiltersButton onClear={onClear} title={`Limpar filtros de ${title}`} />
          <PngExportButton getNode={() => cardRef.current} name={pngName} />
        </div>
      </div>
      <div className="p-4 pt-2">{children}</div>
    </section>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[320px] items-center justify-center text-sm text-slate-400">
      Sem dados para os filtros selecionados
    </div>
  );
}

export default function ChartsSection({ trips }: Props) {
  const [crossTurno, setCrossTurno] = useState(false);
  const [crossMaterial, setCrossMaterial] = useState(false);
  const [showMediaMovel, setShowMediaMovel] = useState(true);
  const chart = useChartTheme();
  const clearChartViews = () => {
    setCrossTurno(false);
    setCrossMaterial(false);
    setShowMediaMovel(true);
  };
  const tooltipStyle = {
    borderRadius: 12,
    border: `1px solid ${chart.tooltipBorder}`,
    backgroundColor: chart.tooltipBg,
    boxShadow: chart.tooltipShadow,
    fontSize: 12,
  };

  const daily = useMemo(() => dailySeries(trips), [trips]);
  const turnos = useMemo(() => countBy(trips, "turno", TURNO_ORDER), [trips]);
  const letras = useMemo(() => stackedByLetraTurno(trips), [trips]);

  return (
    <section className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <ChartCard
          title="Evolução Diária"
          subtitle="Volume de viagens por data com média móvel de 7 dias"
          icon={Activity}
          pngName="evolucao-diaria"
          onClear={clearChartViews}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={`btn-chip ${showMediaMovel ? "btn-chip-active" : ""}`}
                onClick={() => setShowMediaMovel((current) => !current)}
              >
                <TrendingUp size={14} />
                {showMediaMovel ? "Ocultar média móvel" : "Exibir média móvel"}
              </button>
              <button
                type="button"
                className={`btn-chip ${crossMaterial ? "btn-chip-active" : ""}`}
                onClick={() => setCrossMaterial((current) => !current)}
              >
                <Layers3 size={14} />
                Cruzar Data x Material
              </button>
            </div>
          }
        >
          {daily.data.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-64 w-full sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={daily.data} margin={{ top: 36, right: 18, left: 4, bottom: 20 }}>
                  <defs>
                    <linearGradient id="dailyBarGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chart.barFrom} stopOpacity={0.95} />
                      <stop offset="100%" stopColor={chart.barTo} stopOpacity={0.55} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={chart.grid} vertical={false} />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={<WrappedTick fill={chart.axis} />}
                    minTickGap={18}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: chart.axis }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelStyle={{ fontWeight: 600, color: chart.strong }}
                    cursor={{ fill: chart.cursor }}
                  />
                  {crossMaterial ? (
                    <>
                      {daily.materiais.map((material, index) => (
                        <Bar
                          key={material}
                          dataKey={material}
                          name={material}
                          stackId="material"
                          fill={chart.series[index % chart.series.length]}
                          maxBarSize={38}
                          minPointSize={2}
                        >
                          {index === daily.materiais.length - 1 && (
                            <LabelList
                              dataKey="viagens"
                              position="top"
                              style={{ fontSize: 10, fill: chart.label, fontWeight: 600 }}
                            />
                          )}
                        </Bar>
                      ))}
                      <Legend wrapperStyle={{ fontSize: 11, whiteSpace: "normal", lineHeight: "15px", color: chart.axis }} iconType="circle" />
                    </>
                  ) : (
                    <Bar
                      dataKey="viagens"
                      name="Viagens"
                      fill="url(#dailyBarGradient)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={38}
                      minPointSize={2}
                    >
                      <LabelList
                        dataKey="viagens"
                        position="top"
                        style={{ fontSize: 10, fill: chart.label, fontWeight: 600 }}
                      />
                    </Bar>
                  )}
                  {showMediaMovel && (
                    <Line
                      type="monotone"
                      dataKey="media7"
                      name="Média 7 dias"
                      stroke={chart.average}
                      strokeWidth={2.5}
                      dot={false}
                      activeDot={{ r: 4 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      <ChartCard
        title="Distribuição por Turno"
        subtitle="Volume de entregas em cada turno"
        icon={BarChart3}
        pngName="distribuicao-por-turno"
        onClear={clearChartViews}
      >
        {turnos.length === 0 ? (
          <EmptyChart />
        ) : (
          <div className="h-64 w-full sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={turnos} margin={{ top: 36, right: 18, left: 4, bottom: 16 }}>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={<WrappedTick fill={chart.axis} />}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: chart.axis }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ fontWeight: 600, color: chart.strong }}
                  cursor={{ fill: chart.cursor }}
                />
                <Bar dataKey="value" name="Viagens" fill={chart.primary} radius={[6, 6, 0, 0]} maxBarSize={70}>
                  <LabelList
                    dataKey="value"
                    position="top"
                    style={{ fontSize: 11, fill: chart.label, fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>

      <ChartCard
        title="Distribuição por Letra"
        subtitle="Volume de entregas por equipe/turma"
        icon={Users}
        pngName="distribuicao-por-letra"
        onClear={clearChartViews}
        action={
          <button
            type="button"
            className={`btn-chip ${crossTurno ? "btn-chip-active" : ""}`}
            onClick={() => setCrossTurno((current) => !current)}
          >
            <Layers3 size={14} />
            Cruzar Turno x Letra
          </button>
        }
      >
        {letras.data.length === 0 ? (
          <EmptyChart />
        ) : (
          <div className="h-64 w-full sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={letras.data} margin={{ top: 36, right: 18, left: 4, bottom: 16 }}>
                <CartesianGrid stroke={chart.grid} vertical={false} />
                <XAxis
                  dataKey="letra"
                  axisLine={false}
                  tickLine={false}
                  tick={<WrappedTick fill={chart.axis} />}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: chart.axis }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ fontWeight: 600, color: chart.strong }}
                  cursor={{ fill: chart.cursor }}
                />
                {crossTurno ? (
                  <>
                    {letras.turnos.map((turno, index) => (
                      <Bar
                        key={turno}
                        dataKey={turno}
                        name={turno}
                        stackId="turno"
                        fill={chart.series[index % chart.series.length]}
                        maxBarSize={54}
                      />
                    ))}
                    <Legend wrapperStyle={{ fontSize: 11, whiteSpace: "normal", lineHeight: "15px", color: chart.axis }} iconType="circle" />
                  </>
                ) : (
                  <Bar dataKey="total" name="Viagens" fill={chart.secondary} radius={[6, 6, 0, 0]} maxBarSize={54}>
                    <LabelList
                      dataKey="total"
                      position="top"
                      style={{ fontSize: 11, fill: chart.label, fontWeight: 600 }}
                    />
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    </section>
  );
}

"use client";

import { useMemo, useState } from "react";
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
import type { Trip } from "@/lib/types";
import { countBy, dailySeries, stackedByLetraTurno } from "@/lib/analytics";

type Props = { trips: Trip[] };

const SERIES_COLORS = ["#6366f1", "#0ea5e9", "#f59e0b", "#10b981", "#a855f7", "#f43f5e", "#14b8a6"];

const TURNO_ORDER = ["06X12", "12X18", "18X00", "00X06"];

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: "1px solid #e2e8f0",
  boxShadow: "0 12px 32px rgba(15, 23, 42, 0.10)",
  fontSize: 12,
};

function ChartCard({
  title,
  subtitle,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  subtitle: string;
  icon: typeof Activity;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="panel">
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
        {action}
      </div>
      <div className="p-4 pt-2">{children}</div>
    </section>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[280px] items-center justify-center text-sm text-slate-400">
      Sem dados para os filtros selecionados
    </div>
  );
}

export default function ChartsSection({ trips }: Props) {
  const [crossTurno, setCrossTurno] = useState(false);
  const [crossMaterial, setCrossMaterial] = useState(false);
  const [showMediaMovel, setShowMediaMovel] = useState(true);

  const daily = useMemo(() => dailySeries(trips), [trips]);
  const turnos = useMemo(() => countBy(trips, "turno", TURNO_ORDER), [trips]);
  const letras = useMemo(() => stackedByLetraTurno(trips), [trips]);

  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <ChartCard
          title="Evolução Diária"
          subtitle="Volume de viagens por data com média móvel de 7 dias"
          icon={Activity}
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
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={daily.data} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dailyBarGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#818cf8" stopOpacity={0.55} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#eef2f7" vertical={false} />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    minTickGap={18}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    labelStyle={{ fontWeight: 600, color: "#0f172a" }}
                    cursor={{ fill: "rgba(99, 102, 241, 0.06)" }}
                  />
                  {crossMaterial ? (
                    <>
                      {daily.materiais.map((material, index) => (
                        <Bar
                          key={material}
                          dataKey={material}
                          name={material}
                          stackId="material"
                          fill={SERIES_COLORS[index % SERIES_COLORS.length]}
                          maxBarSize={38}
                          minPointSize={2}
                        >
                          {index === daily.materiais.length - 1 && (
                            <LabelList
                              dataKey="viagens"
                              position="top"
                              style={{ fontSize: 10, fill: "#475569", fontWeight: 600 }}
                            />
                          )}
                        </Bar>
                      ))}
                      <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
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
                        style={{ fontSize: 10, fill: "#475569", fontWeight: 600 }}
                      />
                    </Bar>
                  )}
                  {showMediaMovel && (
                    <Line
                      type="monotone"
                      dataKey="media7"
                      name="Média 7 dias"
                      stroke="#f59e0b"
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
      >
        {turnos.length === 0 ? (
          <EmptyChart />
        ) : (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={turnos} margin={{ top: 20, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#eef2f7" vertical={false} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={{ fontWeight: 600, color: "#0f172a" }}
                  cursor={{ fill: "rgba(99, 102, 241, 0.06)" }}
                />
                <Bar dataKey="value" name="Viagens" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={70}>
                  <LabelList
                    dataKey="value"
                    position="top"
                    style={{ fontSize: 11, fill: "#475569", fontWeight: 600 }}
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
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={letras.data} margin={{ top: 20, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#eef2f7" vertical={false} />
                <XAxis
                  dataKey="letra"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={{ fontWeight: 600, color: "#0f172a" }}
                  cursor={{ fill: "rgba(99, 102, 241, 0.06)" }}
                />
                {crossTurno ? (
                  <>
                    {letras.turnos.map((turno, index) => (
                      <Bar
                        key={turno}
                        dataKey={turno}
                        name={turno}
                        stackId="turno"
                        fill={SERIES_COLORS[index % SERIES_COLORS.length]}
                        maxBarSize={54}
                      />
                    ))}
                    <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
                  </>
                ) : (
                  <Bar dataKey="total" name="Viagens" fill="#0ea5e9" radius={[6, 6, 0, 0]} maxBarSize={54}>
                    <LabelList
                      dataKey="total"
                      position="top"
                      style={{ fontSize: 11, fill: "#475569", fontWeight: 600 }}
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

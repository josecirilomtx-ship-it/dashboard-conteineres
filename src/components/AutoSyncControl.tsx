"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, RefreshCw } from "lucide-react";

type Props = {
  enabled: boolean;
  intervalMin: number;
  isMaster: boolean;
  syncing: boolean;
  onChange: (value: { enabled: boolean; intervalMin: number }) => void;
};

const INTERVALS = Array.from({ length: 60 }, (_, index) => index + 1);

export default function AutoSyncControl({
  enabled,
  intervalMin,
  isMaster,
  syncing,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draftInterval, setDraftInterval] = useState(intervalMin);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const intervalLabel = `${intervalMin} ${intervalMin === 1 ? "minuto" : "minutos"}`;

  useEffect(() => {
    setDraftInterval(intervalMin);
  }, [intervalMin]);

  useEffect(() => {
    if (!open) return;

    const handlePointer = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  if (!isMaster) {
    return (
      <button
        type="button"
        className="btn-soft h-10 px-2.5"
        disabled
        title={`Sincronização automática a cada ${intervalLabel}. Somente MASTER_USER pode alterar o intervalo.`}
        aria-label={`Sincronização automática a cada ${intervalLabel}${enabled ? ", ativada" : ", desativada"}. Somente MASTER_USER pode alterar.`}
      >
        <Lock size={16} />
        <span className="hidden md:inline">Auto · {intervalMin} min</span>
        <span className="md:hidden">{intervalMin}m</span>
        {enabled && <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />}
      </button>
    );
  }

  const apply = (nextEnabled: boolean) => {
    onChange({ enabled: nextEnabled, intervalMin: draftInterval });
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        className="btn-soft h-10 px-2.5"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-label={`Sincronização automática a cada ${intervalLabel}${enabled ? ", ativada" : ", desativada"}`}
        title={
          enabled
            ? `Sincronização automática ativa a cada ${intervalLabel}`
            : "Ativar sincronização automática com o Google Drive"
        }
        style={
          enabled
            ? { backgroundColor: "#4f46e5", borderColor: "#6366f1", color: "#ffffff" }
            : undefined
        }
      >
        <RefreshCw className={syncing ? "animate-spin" : ""} size={16} />
        <span className="hidden md:inline">Auto · {intervalMin} min</span>
        <span className="md:hidden">{intervalMin}m</span>
        {enabled && <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(92vw,18rem)] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/10">
          <p className="text-sm font-semibold text-slate-900">Sincronização automática</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Atualiza os dados do Google Drive periodicamente sem apagar seus filtros.
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            A cada login, o intervalo volta para 1 minuto para todos os usuários.
          </p>

          <label className="mt-3 block">
            <span className="field-label">Intervalo (minutos)</span>
            <select
              className="field h-10"
              value={draftInterval}
              onChange={(event) => setDraftInterval(Number(event.target.value))}
              aria-label="Intervalo da sincronização automática em minutos"
            >
              {INTERVALS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} {minutes === 1 ? "minuto" : "minutos"}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-3 flex flex-col gap-2">
            <button type="button" className="btn-primary w-full" onClick={() => apply(true)}>
              Ativar · a cada {draftInterval} {draftInterval === 1 ? "minuto" : "minutos"}
            </button>
            {enabled && (
              <button type="button" className="btn-soft w-full" onClick={() => apply(false)}>
                Desativar sincronização automática
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

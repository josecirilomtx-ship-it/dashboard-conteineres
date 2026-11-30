"use client";

import { CloudDownload, Container, FileSpreadsheet, FileUp, Filter, Loader2, LogOut, RotateCcw } from "lucide-react";
import MasterControls from "@/components/MasterControls";
import ThemeToggle from "@/components/ThemeToggle";
import AutoSyncControl from "@/components/AutoSyncControl";
import type { AuthUser } from "@/lib/types";
import { formatDateTimeBR, formatNumber } from "@/lib/format";

type Props = {
  user: AuthUser;
  fileName?: string;
  totalRows: number;
  sheetCount: number;
  loading: boolean;
  lastUpdated?: string;
  onNewFile: () => void;
  onSyncDrive: () => void;
  onReset: () => void;
  onLogout: () => void;
  onOpenFilters: () => void;
  autoSync: { enabled: boolean; intervalMin: number };
  onAutoSyncChange: (value: { enabled: boolean; intervalMin: number }) => void;
};

export default function Header({
  user,
  fileName,
  totalRows,
  sheetCount,
  loading,
  lastUpdated,
  onNewFile,
  onSyncDrive,
  onReset,
  onLogout,
  onOpenFilters,
  autoSync,
  onAutoSyncChange,
}: Props) {
  const initials = user.username.slice(0, 2).toLocaleUpperCase("pt-BR");

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-md shadow-indigo-600/20">
            <Container size={20} strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-slate-900">
              Gestão de Entregas
            </h1>
            <p className="truncate text-[11px] text-slate-500">
              {lastUpdated ? `Atualizado em ${formatDateTimeBR(lastUpdated)}` : "Painel operacional de contêineres"}
            </p>
            <span className="mt-1 inline-flex items-center rounded-lg border border-indigo-300 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-indigo-700">
              Versão {process.env.NEXT_PUBLIC_VERSION_DATE ?? "—"}
            </span>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          <ThemeToggle />

          <button
            type="button"
            className="btn-soft h-10 w-10 px-0"
            onClick={onOpenFilters}
            title="Filtros globais"
            aria-label="Filtros globais"
          >
            <Filter size={16} />
          </button>

          {fileName && (
            <div className="hidden max-w-[280px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 md:flex">
              <FileSpreadsheet className="shrink-0 text-emerald-600" size={16} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-700">{fileName}</p>
                <p className="text-[10px] text-slate-500">
                  {formatNumber(totalRows)} viagens · {sheetCount} {sheetCount === 1 ? "aba" : "abas"}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={onSyncDrive}
            disabled={loading}
            title="Sincronização manual com o Google Drive"
          >
            {loading ? <Loader2 className="animate-spin" size={16} /> : <CloudDownload size={16} />}
            <span className="hidden md:inline">
              {loading ? "Sincronizando..." : "Sincronização manual"}
            </span>
            <span className="md:hidden">{loading ? "Sincronizando..." : "Manual"}</span>
          </button>

          <AutoSyncControl
            enabled={autoSync.enabled}
            intervalMin={autoSync.intervalMin}
            isMaster={user.role === "master"}
            syncing={loading}
            onChange={onAutoSyncChange}
          />

          <button type="button" className="btn-soft" onClick={onNewFile} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" size={16} /> : <FileUp size={16} />}
            <span className="hidden sm:inline">Carregar Nova Planilha</span>
            <span className="sm:hidden">Nova Planilha</span>
          </button>

          {fileName && (
            <button
              type="button"
              className="btn-soft px-2.5"
              onClick={onReset}
              title="Limpar dados e voltar ao upload"
              aria-label="Limpar dados"
            >
              <RotateCcw size={16} />
            </button>
          )}

          {user.role === "master" && <MasterControls />}

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-700">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="max-w-[150px] truncate text-xs font-medium text-slate-700">{user.username}</p>
              <p className="text-[10px] text-slate-500">
                <span
                  className={
                    user.role === "master"
                      ? "font-semibold text-indigo-600"
                      : "font-semibold text-sky-600"
                  }
                >
                  {user.role}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn-soft px-2.5"
            onClick={onLogout}
            title="Sair"
            aria-label="Sair"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </div>
    </header>
  );
}

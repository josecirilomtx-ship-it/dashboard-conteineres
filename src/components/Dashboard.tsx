"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import Header from "@/components/Header";
import UploadScreen from "@/components/UploadScreen";
import FilterBar from "@/components/FilterBar";
import KpiCards from "@/components/KpiCards";
import MaterialTimeCard from "@/components/MaterialTimeCard";
import FirstTripCard from "@/components/FirstTripCard";
import DeliveryGapCard from "@/components/DeliveryGapCard";
import ChartsSection from "@/components/ChartsSection";
import Rankings from "@/components/Rankings";
import TripsTable from "@/components/TripsTable";
import ExportButtons from "@/components/ExportButtons";
import { ClearFiltersContext } from "@/components/ClearFiltersContext";
import GlobalFiltersModal from "@/components/GlobalFiltersModal";
import { applyFilters, defaultFilters, EMPTY_FILTERS, getDateBounds, uniqueSorted } from "@/lib/analytics";
import {
  computeKpis,
  containersByMaterial,
  deliveriesByShift,
  locationShares,
  topOccurrences,
} from "@/lib/analytics";
import { formatDateTimeBR } from "@/lib/format";
import { parseWorkbook } from "@/lib/spreadsheet";
import { AUTO_SYNC_KEY, DEFAULT_AUTO_SYNC, LOGIN_SYNC_KEY } from "@/lib/sync";
import type { AutoSyncSettings } from "@/lib/sync";
import type { AuthUser, Dataset, FilterState } from "@/lib/types";

const STORAGE_KEY = "dashboard-entregas:dataset:v1";
const DRIVE_API_URL = "/api/entregas";

function loadAutoSync(): AutoSyncSettings {
  if (typeof window === "undefined") return DEFAULT_AUTO_SYNC;
  try {
    const raw = window.localStorage.getItem(AUTO_SYNC_KEY);
    if (!raw) return DEFAULT_AUTO_SYNC;
    const parsed = JSON.parse(raw) as Partial<AutoSyncSettings>;
    const intervalMin = Number(parsed.intervalMin);
    return {
      enabled: parsed.enabled !== false,
      intervalMin: Number.isInteger(intervalMin) && intervalMin >= 1 && intervalMin <= 60 ? intervalMin : 1,
    };
  } catch {
    return DEFAULT_AUTO_SYNC;
  }
}

export default function Dashboard({ user }: { user: AuthUser }) {
  const router = useRouter();
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Lendo planilha...");
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(() => defaultFilters());
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Valor inicial igual ao do servidor; a preferência é carregada após a montagem.
  const [autoSync, setAutoSync] = useState<AutoSyncSettings>(DEFAULT_AUTO_SYNC);
  const [autoSyncReady, setAutoSyncReady] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const autoSyncedRef = useRef(false);
  const loginSyncRef = useRef(false);
  const autoSyncInitRef = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Dataset;
        if (parsed && parsed.sheets && typeof parsed.sheets === "object") {
          setDataset(parsed);
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3000);
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        const data = (await response.json()) as { authenticated?: boolean };
        if (data.authenticated === false) window.location.reload();
      } catch {
        // Falha temporária de rede não encerra a sessão local.
      } finally {
        window.clearTimeout(timeout);
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (dataset) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      setError(
        "Não foi possível salvar os dados no navegador (espaço insuficiente no localStorage). Os dados continuam disponíveis nesta sessão.",
      );
    }
  }, [dataset, hydrated]);

  const openPicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFile = useCallback(async (file: File) => {
    const name = file.name.toLowerCase();
    if (!name.endsWith(".xlsx") && !name.endsWith(".xls") && !name.endsWith(".csv")) {
      setError("Formato não suportado. Selecione um arquivo .xlsx, .xls ou .csv.");
      return;
    }

    setError(null);
    setLoading(true);
    setLoadingMessage("Lendo planilha...");
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseWorkbook(buffer, file.name);
      setDataset(parsed);
      setFilters(defaultFilters());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível ler a planilha. Verifique se o arquivo está válido.",
      );
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, []);

  const syncDrive = useCallback(
    async (force = false, silent = false) => {
      if (!silent) {
        setError(null);
        setLoading(true);
        setLoadingMessage("Sincronizando Google Drive...");
      }
      try {
        const response = await fetch(DRIVE_API_URL, {
          method: force ? "POST" : "GET",
          cache: "no-store",
          credentials: "same-origin",
        });
        const payload = (await response.json().catch(() => null)) as
          | (Dataset & { error?: string })
          | { error?: string }
          | null;

        if (!response.ok) {
          throw new Error(
            payload?.error || `Não foi possível sincronizar com o Google Drive (HTTP ${response.status}).`,
          );
        }

        if (!payload || !("sheets" in payload) || typeof payload.sheets !== "object") {
          throw new Error("O servidor retornou um payload inválido para os dados do Google Drive.");
        }

        setDataset(payload);
        // A sincronização automática preserva os filtros que o usuário está usando.
        if (!silent) setFilters(defaultFilters());
      } catch (cause) {
        if (!silent) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível sincronizar com o Google Drive.",
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    // O Strict Mode do dev executa efeitos de montagem duas vezes; o sinal de
    // login só pode ser consumido uma vez.
    if (autoSyncInitRef.current) return;
    autoSyncInitRef.current = true;
    let freshLogin = false;
    try {
      freshLogin = window.sessionStorage.getItem(LOGIN_SYNC_KEY) === "1";
      window.sessionStorage.removeItem(LOGIN_SYNC_KEY);
    } catch {
      // sessionStorage indisponível: mantém a preferência já salva.
    }
    loginSyncRef.current = freshLogin;
    // Todo login começa com sincronização automática ativa a cada 1 minuto.
    setAutoSync(freshLogin ? DEFAULT_AUTO_SYNC : loadAutoSync());
    setAutoSyncReady(true);
  }, []);

  useEffect(() => {
    // A cada login, buscar a versão mais recente do Google Drive.
    if (!hydrated || !loginSyncRef.current || autoSyncedRef.current) return;
    autoSyncedRef.current = true;
    void syncDrive();
  }, [hydrated, syncDrive]);

  useEffect(() => {
    // Não grava o padrão antes de carregar a preferência salva.
    if (!autoSyncReady) return;
    try {
      window.localStorage.setItem(AUTO_SYNC_KEY, JSON.stringify(autoSync));
    } catch {
      // Configuração não persistida: o valor continua válido nesta sessão.
    }
  }, [autoSync, autoSyncReady]);

  const hasDataset = Boolean(dataset);
  useEffect(() => {
    if (!autoSync.enabled || !hasDataset) return;
    const timer = window.setInterval(
      () => {
        void syncDrive(false, true);
      },
      autoSync.intervalMin * 60_000,
    );
    return () => window.clearInterval(timer);
  }, [autoSync.enabled, autoSync.intervalMin, hasDataset, syncDrive]);

  const handleReset = useCallback(() => {
    setDataset(null);
    setFilters(defaultFilters());
    setError(null);
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignora falhas de armazenamento local ao encerrar a sessão.
      }
      router.refresh();
    }
  }, [router]);

  const handleSheetChange = useCallback((sheet: string) => {
    setDataset((current) => (current ? { ...current, activeSheet: sheet } : current));
  }, []);

  const allTrips = useMemo(() => (dataset ? Object.values(dataset.sheets).flat() : []), [dataset]);
  const activeTrips = useMemo(() => {
    if (!dataset) return [];
    if (dataset.activeSheet === "ALL") return allTrips;
    return dataset.sheets[dataset.activeSheet] ?? [];
  }, [dataset, allTrips]);

  const filteredTrips = useMemo(() => applyFilters(activeTrips, filters), [activeTrips, filters]);
  const clearAllFilters = useCallback(() => setFilters(EMPTY_FILTERS), []);
  const openFilters = useCallback(() => setFiltersOpen(true), []);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);
  const hasActiveFilters = Object.values(filters).some((value) => value.trim().length > 0);
  const filterContextValue = useMemo(
    () => ({ clearFilters: clearAllFilters, hasActiveFilters }),
    [clearAllFilters, hasActiveFilters],
  );
  const kpis = useMemo(() => computeKpis(filteredTrips), [filteredTrips]);
  const occurrenceTop = useMemo(() => topOccurrences(filteredTrips), [filteredTrips]);
  const shiftTotals = useMemo(() => deliveriesByShift(filteredTrips), [filteredTrips]);
  const materialCounts = useMemo(() => containersByMaterial(filteredTrips), [filteredTrips]);
  const locationPercentages = useMemo(() => locationShares(filteredTrips), [filteredTrips]);
  const bounds = useMemo(() => getDateBounds(activeTrips), [activeTrips]);
  const options = useMemo(
    () => ({
      turnos: uniqueSorted(activeTrips.map((trip) => trip.turno)),
      letras: uniqueSorted(activeTrips.map((trip) => trip.letra)),
      statuses: uniqueSorted(activeTrips.map((trip) => trip.status)),
      locais: uniqueSorted(activeTrips.map((trip) => trip.local)),
      sheets: dataset ? Object.keys(dataset.sheets) : [],
    }),
    [activeTrips, dataset],
  );

  return (
    <ClearFiltersContext.Provider value={filterContextValue}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      <Header
        user={user}
        fileName={dataset?.fileName}
        totalRows={allTrips.length}
        sheetCount={dataset ? Object.keys(dataset.sheets).length : 0}
        loading={loading}
        lastUpdated={dataset?.loadedAt}
        onNewFile={openPicker}
        onSyncDrive={() => void syncDrive(true)}
        onReset={handleReset}
        onLogout={() => void handleLogout()}
        onOpenFilters={openFilters}
        autoSync={autoSync}
        onAutoSyncChange={setAutoSync}
      />

      <main className="mx-auto max-w-[1600px] space-y-4 px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        {!hydrated ? (
          <div className="panel flex h-72 items-center justify-center gap-2 text-sm text-slate-400">
            <Loader2 className="animate-spin" size={18} />
            Carregando painel...
          </div>
        ) : !dataset ? (
          <UploadScreen
            onFile={(file) => void handleFile(file)}
            openPicker={openPicker}
            onSyncDrive={() => void syncDrive(true)}
            loading={loading}
            loadingMessage={loadingMessage}
            error={error}
          />
        ) : (
          <>
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <AlertCircle className="mt-0.5 shrink-0" size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-xs text-slate-500">
                Planilha <span className="font-medium text-slate-700">{dataset.fileName}</span> carregada em{" "}
                {formatDateTimeBR(dataset.loadedAt)} · {allTrips.length.toLocaleString("pt-BR")} registros
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <ExportButtons
                  targetRef={reportRef}
                  baseName={`${dataset.fileName.replace(/\.[^.]+$/, "")}-relatorio-${new Date().toISOString().slice(0, 10)}`}
                />
                <p className="text-[11px] text-slate-400">Persistência automática neste navegador</p>
              </div>
            </div>

            <FilterBar
              filters={filters}
              onChange={setFilters}
              options={options}
              activeSheet={dataset.activeSheet}
              onSheetChange={handleSheetChange}
              bounds={bounds}
              resultCount={filteredTrips.length}
              totalCount={activeTrips.length}
              onClear={clearAllFilters}
            />

            <div ref={reportRef} className="space-y-4 rounded-2xl bg-white p-4">
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-slate-900">Relatório de Entregas</h2>
                  <p className="text-xs text-slate-500">
                    {dataset.fileName} · {formatDateTimeBR(dataset.loadedAt)} ·{" "}
                    {filteredTrips.length.toLocaleString("pt-BR")} viagens filtradas
                  </p>
                </div>
                <p className="text-[11px] text-slate-400">
                  Versão {process.env.NEXT_PUBLIC_VERSION_DATE ?? "—"} · Gerado em{" "}
                  {formatDateTimeBR(new Date().toISOString())}
                </p>
              </div>

              <KpiCards
                kpis={kpis}
                occurrenceTop={occurrenceTop}
                materialCounts={materialCounts}
                locationPercentages={locationPercentages}
                shiftTotals={shiftTotals}
              />

              <MaterialTimeCard trips={filteredTrips} />

              <FirstTripCard trips={activeTrips} />

              <DeliveryGapCard trips={filteredTrips} />

              <ChartsSection trips={filteredTrips} />

              <Rankings trips={filteredTrips} />
            </div>

            <TripsTable trips={filteredTrips} />
          </>
        )}
      </main>

      <footer className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 pb-6 text-[11px] text-slate-400 sm:px-6 lg:px-8">
        <span>Gestão de Entregas · Dashboard operacional</span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={13} />
          Dados do Google Drive processados no servidor · uploads locais processados no navegador
        </span>
      </footer>

      <GlobalFiltersModal
        open={filtersOpen}
        onClose={closeFilters}
        filters={filters}
        onChange={setFilters}
        options={options}
        activeSheet={dataset?.activeSheet ?? "ALL"}
        onSheetChange={handleSheetChange}
        bounds={bounds}
        resultCount={filteredTrips.length}
        totalCount={activeTrips.length}
        onClear={clearAllFilters}
      />
    </ClearFiltersContext.Provider>
  );
}

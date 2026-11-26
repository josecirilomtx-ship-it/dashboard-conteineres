"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { applyFilters, EMPTY_FILTERS, getDateBounds, uniqueSorted } from "@/lib/analytics";
import { computeKpis, containersByMaterial, locationShares, topOccurrences } from "@/lib/analytics";
import { formatDateTimeBR } from "@/lib/format";
import { parseWorkbook } from "@/lib/spreadsheet";
import type { Dataset, FilterState } from "@/lib/types";

const STORAGE_KEY = "dashboard-entregas:dataset:v1";
const DRIVE_FILE_NAME = "BD_Entregas.csv";
const DRIVE_FILE_URL = `/${DRIVE_FILE_NAME}`;

export default function Dashboard() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseWorkbook(buffer, file.name);
      setDataset(parsed);
      setFilters(EMPTY_FILTERS);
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

  const handleDriveFile = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(DRIVE_FILE_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(
          response.status === 404
            ? `${DRIVE_FILE_NAME} não encontrado. Execute "npm run drive" para baixar a versão mais recente do Google Drive.`
            : `Não foi possível carregar ${DRIVE_FILE_NAME} (HTTP ${response.status}).`,
        );
      }

      const buffer = await response.arrayBuffer();
      const parsed = await parseWorkbook(buffer, DRIVE_FILE_NAME);
      setDataset(parsed);
      setFilters(EMPTY_FILTERS);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : `Não foi possível carregar ${DRIVE_FILE_NAME} do Google Drive.`,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleReset = useCallback(() => {
    setDataset(null);
    setFilters(EMPTY_FILTERS);
    setError(null);
  }, []);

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
  const kpis = useMemo(() => computeKpis(filteredTrips), [filteredTrips]);
  const occurrenceTop = useMemo(() => topOccurrences(filteredTrips), [filteredTrips]);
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
    <>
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
        fileName={dataset?.fileName}
        totalRows={allTrips.length}
        sheetCount={dataset ? Object.keys(dataset.sheets).length : 0}
        loading={loading}
        onNewFile={openPicker}
        onDriveFile={() => void handleDriveFile()}
        onReset={handleReset}
      />

      <main className="mx-auto max-w-[1600px] space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        {!hydrated ? (
          <div className="panel flex h-72 items-center justify-center gap-2 text-sm text-slate-400">
            <Loader2 className="animate-spin" size={18} />
            Carregando painel...
          </div>
        ) : !dataset ? (
          <UploadScreen
            onFile={(file) => void handleFile(file)}
            openPicker={openPicker}
            onDriveFile={() => void handleDriveFile()}
            loading={loading}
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
              <p className="text-[11px] text-slate-400">Persistência automática neste navegador</p>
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
              onClear={() => setFilters(EMPTY_FILTERS)}
            />

            <KpiCards
              kpis={kpis}
              occurrenceTop={occurrenceTop}
              materialCounts={materialCounts}
              locationPercentages={locationPercentages}
            />

            <MaterialTimeCard trips={filteredTrips} />

            <FirstTripCard trips={activeTrips} />

            <DeliveryGapCard trips={filteredTrips} />

            <ChartsSection trips={filteredTrips} />

            <Rankings trips={filteredTrips} />

            <TripsTable trips={filteredTrips} />
          </>
        )}
      </main>

      <footer className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 pb-6 text-[11px] text-slate-400 sm:px-6 lg:px-8">
        <span>Gestão de Entregas · Dashboard operacional</span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={13} />
          Planilhas processadas localmente, sem envio de dados a servidores
        </span>
      </footer>
    </>
  );
}

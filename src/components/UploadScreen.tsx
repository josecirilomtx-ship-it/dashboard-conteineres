"use client";

import { useState } from "react";
import { AlertCircle, BarChart3, CloudDownload, FileSpreadsheet, Loader2, ShieldCheck, Trophy, UploadCloud } from "lucide-react";

type Props = {
  onFile: (file: File) => void;
  openPicker: () => void;
  onSyncDrive: () => void;
  loading: boolean;
  loadingMessage: string;
  error: string | null;
};

const HIGHLIGHTS = [
  { icon: BarChart3, text: "Indicadores e gráficos em tempo real" },
  { icon: Trophy, text: "Rankings de motoristas e cavalos" },
  { icon: ShieldCheck, text: "Drive via API Route; upload local opcional" },
];

export default function UploadScreen({
  onFile,
  openPicker,
  onSyncDrive,
  loading,
  loadingMessage,
  error,
}: Props) {
  const [dragging, setDragging] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white px-6 py-14 shadow-sm sm:px-12 sm:py-20">
      <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-indigo-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-sky-200/40 blur-3xl" />

      <div className="relative mx-auto max-w-2xl text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/20">
          <FileSpreadsheet size={26} strokeWidth={1.8} />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Seu painel de entregas começa aqui
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
          Sincronize o BD_Entregas.csv diretamente do Google Drive ou arraste uma planilha local para
          visualizar indicadores, evolução diária, rankings de produtividade e a tabela analítica.
        </p>

        <div
          role="button"
          tabIndex={0}
          aria-label="Área para arrastar planilha Excel"
          onClick={() => !loading && openPicker()}
          onKeyDown={(event) => {
            if ((event.key === "Enter" || event.key === " ") && !loading) {
              event.preventDefault();
              openPicker();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file && !loading) onFile(file);
          }}
          className={`group mt-9 cursor-pointer rounded-2xl border-2 border-dashed px-6 py-12 transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 sm:py-14 ${
            dragging
              ? "border-indigo-500 bg-indigo-50/80"
              : "border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/40"
          }`}
        >
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl transition-transform group-hover:-translate-y-0.5 ${
              dragging ? "bg-indigo-600 text-white" : "bg-white text-indigo-600 shadow-sm"
            }`}
          >
            {loading ? <Loader2 className="animate-spin" size={24} /> : <UploadCloud size={24} />}
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-800">
            {loading ? loadingMessage : "Arraste o arquivo aqui ou clique para selecionar"}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Upload manual (opcional): .xlsx, .xls e .csv · todas as abas são lidas
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="btn-primary" onClick={onSyncDrive} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" size={16} /> : <CloudDownload size={16} />}
            {loading ? "Sincronizando Google Drive..." : "Carregar BD_Entregas.csv do Drive"}
          </button>
          <button type="button" className="btn-soft" onClick={openPicker} disabled={loading}>
            Carregar planilha local
          </button>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          A leitura do Drive é feita pelo servidor, sem scripts locais.
        </p>

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-left text-sm text-rose-700">
            <AlertCircle className="mt-0.5 shrink-0" size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-9 grid gap-3 text-left sm:grid-cols-3">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5">
              <Icon className="shrink-0 text-indigo-500" size={17} />
              <span className="text-xs leading-5 text-slate-600">{text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { FileImage, FileText, Loader2 } from "lucide-react";
import { exportNodeAsPdf, exportNodeAsPng } from "@/lib/exportReport";

type Format = "png" | "pdf";

type Props = {
  targetRef: React.RefObject<HTMLElement | null>;
  baseName: string;
};

export default function ExportButtons({ targetRef, baseName }: Props) {
  const [exporting, setExporting] = useState<Format | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExport(format: Format) {
    const node = targetRef.current;
    if (!node || exporting) return;

    setError(null);
    setExporting(format);
    try {
      if (format === "png") {
        await exportNodeAsPng(node, baseName);
      } else {
        await exportNodeAsPdf(node, baseName);
      }
    } catch {
      setError("Não foi possível gerar o arquivo. Tente novamente.");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-medium text-slate-500">Exportar:</span>
      <button
        type="button"
        className="btn-soft px-2.5 py-1.5 text-xs"
        onClick={() => void handleExport("png")}
        disabled={exporting !== null}
        title="Baixar gráficos e cards em PNG no tamanho A3 (3508 x 4961 px)"
      >
        {exporting === "png" ? <Loader2 className="animate-spin" size={14} /> : <FileImage size={14} />}
        PNG
      </button>
      <button
        type="button"
        className="btn-soft px-2.5 py-1.5 text-xs"
        onClick={() => void handleExport("pdf")}
        disabled={exporting !== null}
        title="Baixar gráficos e cards em PDF no tamanho A4 (página única)"
      >
        {exporting === "pdf" ? <Loader2 className="animate-spin" size={14} /> : <FileText size={14} />}
        PDF
      </button>
      {error && <span className="text-[11px] text-rose-600">{error}</span>}
    </div>
  );
}

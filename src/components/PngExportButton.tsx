"use client";

import { useState } from "react";
import { ImageDown, Loader2 } from "lucide-react";
import { exportElementAsPng } from "@/lib/exportReport";

type Props = {
  getNode: () => HTMLElement | null;
  name: string;
  className?: string;
};

export default function PngExportButton({ getNode, name, className = "btn-soft h-10 w-10 px-0" }: Props) {
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const label =
    status === "error"
      ? `Falha ao exportar ${name} em PNG. Tentar novamente.`
      : `Exportar ${name} em PNG`;

  async function handleClick() {
    const node = getNode();
    if (!node || status === "loading") return;

    setStatus("loading");
    try {
      await exportElementAsPng(node, name);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => void handleClick()}
      disabled={status === "loading"}
      title={label}
      aria-label={label}
    >
      {status === "loading" ? <Loader2 className="animate-spin" size={14} /> : <ImageDown size={14} />}
    </button>
  );
}

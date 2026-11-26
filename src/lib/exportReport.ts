import { toCanvas } from "html-to-image";
import { jsPDF } from "jspdf";

// Resolução de 300 DPI em papel retrato.
const PAGE_SIZES = {
  a4: { width: 2480, height: 3508 },
  a3: { width: 3508, height: 4961 },
} as const;

type PageSize = (typeof PAGE_SIZES)[keyof typeof PAGE_SIZES];

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function captureReport(node: HTMLElement): Promise<HTMLCanvasElement> {
  return toCanvas(node, {
    backgroundColor: "#ffffff",
    // Captura em alta resolução; o redimensionamento final usa interpolação suave.
    pixelRatio: 3,
    skipFonts: true,
    cacheBust: true,
    // Botões de controle não fazem parte do relatório exportado.
    filter: (element) => element.tagName !== "BUTTON",
  });
}

function fitToPage(source: HTMLCanvasElement, page: PageSize): HTMLCanvasElement {
  const output = document.createElement("canvas");
  output.width = page.width;
  output.height = page.height;

  const context = output.getContext("2d");
  if (!context) {
    throw new Error("Não foi possível criar o canvas de exportação.");
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, page.width, page.height);

  const scale = Math.min(page.width / source.width, page.height / source.height);
  const width = source.width * scale;
  const height = source.height * scale;

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, (page.width - width) / 2, (page.height - height) / 2, width, height);

  return output;
}

export async function exportNodeAsPng(node: HTMLElement, baseName: string): Promise<void> {
  const captured = await captureReport(node);
  // PNG em A3 (3508 x 4961 px).
  const page = fitToPage(captured, PAGE_SIZES.a3);
  triggerDownload(page.toDataURL("image/png"), `${baseName}.png`);
}

/** Remove acentos e caracteres inválidos para compor um nome de arquivo. */
export function toPngFileName(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "exportacao"
  );
}

/**
 * Exporta apenas o bloco indicado em PNG, mantendo a proporção e o tamanho em
 * que ele aparece no dashboard. A resolução é ampliada (3x a 4x) para nitidez.
 */
export async function exportElementAsPng(node: HTMLElement, baseName: string): Promise<void> {
  const rect = node.getBoundingClientRect();
  const pixelRatio = Math.min(4, Math.max(3, window.devicePixelRatio * 2));
  const background = getComputedStyle(node).backgroundColor;

  const canvas = await toCanvas(node, {
    backgroundColor: background && background !== "rgba(0, 0, 0, 0)" ? background : "#ffffff",
    pixelRatio,
    width: Math.max(1, Math.round(rect.width)),
    height: Math.max(1, Math.round(rect.height)),
    skipFonts: true,
    cacheBust: true,
    // Controles de interface não fazem parte da imagem exportada.
    filter: (element) => element.tagName !== "BUTTON",
  });

  triggerDownload(canvas.toDataURL("image/png"), `${toPngFileName(baseName)}.png`);
}

export async function exportNodeAsPdf(node: HTMLElement, baseName: string): Promise<void> {
  const captured = await captureReport(node);
  // PDF em A4: imagem já no formato A4, em uma única página (sem cortes entre páginas).
  const page = fitToPage(captured, PAGE_SIZES.a4);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
    compress: true,
  });
  pdf.setProperties({ title: baseName });
  pdf.addImage(page.toDataURL("image/png"), "PNG", 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
  pdf.save(`${baseName}.pdf`);
}

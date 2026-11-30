import { execSync } from "node:child_process";
import type { NextConfig } from "next";

/** Data da última modificação (último commit), no fuso do Brasil. */
function versionDate(): string {
  let iso = "";
  try {
    iso = execSync("git log -1 --format=%cI", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000,
    }).trim();
  } catch {
    // Sem histórico Git (ex.: export sem .git), usa a data do build.
  }

  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return "—";

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );

  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_VERSION_DATE: versionDate(),
  },
};

export default nextConfig;

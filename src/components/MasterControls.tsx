"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Ban, CheckCircle2, Loader2, LogOut, RefreshCw, Users, X } from "lucide-react";
import { formatDateTimeBR } from "@/lib/format";

type ViewerSession = {
  loginAt: number;
  lastSeen: number;
  exp: number;
};

type Viewer = {
  username: string;
  blocked: boolean;
  active: boolean;
  sessions: ViewerSession[];
};

type Action = "block" | "unblock" | "force-logout";

function isoFromSeconds(seconds: number): string {
  return new Date(seconds * 1000).toISOString();
}

export default function MasterControls() {
  const [open, setOpen] = useState(false);
  const [viewers, setViewers] = useState<Viewer[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/admin", { cache: "no-store" });
      const data = (await response.json()) as { viewers?: Viewer[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Falha ao carregar usuários.");
      setViewers(data.viewers ?? []);
    } catch {
      setError("Não foi possível carregar os usuários viewers.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void load();
    const timer = window.setInterval(() => void load(true), 15_000);
    return () => window.clearInterval(timer);
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const runAction = async (action: Action, viewer: Viewer) => {
    const key = `${action}:${viewer.username}`;
    setBusy(key);
    setError(null);
    try {
      const response = await fetch("/api/auth/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, username: viewer.username }),
      });
      const data = (await response.json()) as { viewers?: Viewer[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Falha ao atualizar o usuário.");
      if (data.viewers) setViewers(data.viewers);
    } catch {
      setError("Não foi possível concluir a ação. Tente novamente.");
    } finally {
      setBusy(null);
    }
  };

  const onlineCount = viewers.filter((viewer) => viewer.active && !viewer.blocked).length;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        className="btn-soft px-2.5"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Controle de usuários (somente master)"
      >
        <Users size={16} />
        <span className="hidden sm:inline">Gestão de Usuários</span>
        <span className="sm:hidden">Usuários</span>
        {onlineCount > 0 && (
          <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
            {onlineCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Controle de usuários viewers"
          className="absolute right-0 top-full z-50 mt-2 max-h-[85vh] w-[95vw] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/10 sm:w-[42rem] sm:max-w-2xl"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div>
              <p className="text-xs font-semibold text-slate-900">Usuários viewers</p>
              <p className="text-[10px] text-slate-500">
                {loading ? "Carregando..." : `${onlineCount} online · ${viewers.length} cadastrados`}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                onClick={() => void load()}
                title="Atualizar lista"
                aria-label="Atualizar lista de usuários"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
              <button
                type="button"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                onClick={() => setOpen(false)}
                title="Fechar"
                aria-label="Fechar painel de usuários"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {error && <p className="mt-2 text-[11px] text-rose-600">{error}</p>}

          <div className="mt-2 hidden grid-cols-[minmax(0,1fr)_130px_auto] gap-3 border-b border-slate-100 px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:grid">
            <span>Usuário</span>
            <span>Status</span>
            <span>Ações</span>
          </div>

          <div className="mt-2.5 space-y-2 sm:max-h-[360px] sm:overflow-y-auto sm:pr-0.5">
            {!loading && viewers.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">Nenhum usuário viewer configurado.</p>
            )}
            {viewers.map((viewer) => {
              const lastSession = viewer.sessions[0];
              const isBusy = busy !== null;
              return (
                <div key={viewer.username} className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                  <div className="flex flex-col gap-2 sm:grid sm:grid-cols-[minmax(0,1fr)_130px_auto] sm:items-center sm:gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-800">{viewer.username}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {viewer.active
                          ? `Logado · ${viewer.sessions.length} ${viewer.sessions.length === 1 ? "sessão" : "sessões"}`
                          : "Offline"}
                        {viewer.blocked && (
                          <span className="ml-1 font-semibold text-rose-600">· Bloqueado</span>
                        )}
                      </p>
                      {lastSession && (
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          Última atividade: {formatDateTimeBR(isoFromSeconds(lastSession.lastSeen))}
                        </p>
                      )}
                    </div>
                    <span
                      className={`w-fit shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        viewer.blocked
                          ? "bg-rose-100 text-rose-700"
                          : viewer.active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {viewer.blocked ? "Bloqueado" : viewer.active ? "Logado" : "Offline"}
                    </span>
                    <div className="flex flex-wrap gap-1.5 sm:flex-nowrap">
                      <button
                        type="button"
                        className="btn-chip min-h-[40px] w-full py-1 text-[11px] sm:w-auto"
                        disabled={isBusy}
                        onClick={() => void runAction(viewer.blocked ? "unblock" : "block", viewer)}
                      >
                        {busy === `${viewer.blocked ? "unblock" : "block"}:${viewer.username}` ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : viewer.blocked ? (
                          <CheckCircle2 size={12} />
                        ) : (
                          <Ban size={12} />
                        )}
                        {viewer.blocked ? "Liberar" : "Bloquear"}
                      </button>
                      <button
                        type="button"
                        className="btn-chip min-h-[40px] w-full py-1 text-[11px] sm:w-auto"
                        disabled={isBusy || !viewer.active}
                        onClick={() => void runAction("force-logout", viewer)}
                        title="Encerrar todas as sessões deste usuário"
                      >
                        {busy === `force-logout:${viewer.username}` ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <LogOut size={12} />
                        )}
                        Forçar saída
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Container, Loader2, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { LOGIN_SYNC_KEY } from "@/lib/sync";
import type { AuthUser } from "@/lib/types";

const SESSION_CHECK_TIMEOUT_MS = 4000;

export default function LoginScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const redirectTimer = useRef<number | undefined>(undefined);

  // Verificação inicial: timeout de rede + finally garantem que o formulário
  // nunca fica preso em "Verificando sessão...".
  useEffect(() => {
    let active = true;
    const emergencyTimer = window.setTimeout(() => {
      if (active) {
        setCheckingSession(false);
        setLoading(false);
      }
    }, SESSION_CHECK_TIMEOUT_MS + 1000);

    void (async () => {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          signal: AbortSignal.timeout(SESSION_CHECK_TIMEOUT_MS),
        });
        const payload = (await response.json().catch(() => null)) as
          | { authenticated?: boolean; user?: AuthUser }
          | null;

        if (active && response.ok && payload?.authenticated) {
          setUser(payload.user ?? null);
          router.refresh();
        }
      } catch {
        // Rede indisponível ou timeout: segue com o formulário de login.
      } finally {
        window.clearTimeout(emergencyTimer);
        if (active) {
          setCheckingSession(false);
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
      window.clearTimeout(emergencyTimer);
    };
  }, [router]);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) window.clearTimeout(redirectTimer.current);
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || checkingSession || user) return;

    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ username: username.trim(), password: password.trim() }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; authenticated?: boolean; user?: AuthUser }
        | null;

      if (!response.ok || !payload?.authenticated) {
        const detail = typeof payload?.error === "string" ? payload.error.trim() : "";
        const status = response.status;

        if (detail) {
          setError(status ? `${detail} (HTTP ${status})` : detail);
        } else if (status === 401) {
          setError("Usuário ou senha inválidos (HTTP 401).");
        } else if (status === 403) {
          setError("Acesso negado (HTTP 403).");
        } else if (status >= 500) {
          setError(`Erro interno no servidor (HTTP ${status}). Tente novamente em instantes.`);
        } else if (status) {
          setError(`Não foi possível entrar (HTTP ${status}). Tente novamente.`);
        } else {
          setError("Não foi possível contatar o servidor. Verifique a conexão e tente novamente.");
        }
        return;
      }

      // Sinaliza ao Dashboard que este acesso é um login: ele sincroniza o
      // Google Drive e redefine o auto-sync para 1 minuto.
      try {
        window.sessionStorage.setItem(LOGIN_SYNC_KEY, "1");
      } catch {
        // sessionStorage indisponível: o Dashboard mantém a preferência salva.
      }

      // Atualiza o utilizador autenticado diretamente no estado da aplicação e
      // pede um novo render dos Server Components com o cookie já gravado.
      setUser(payload.user ?? { username: username.trim(), role: "master" });
      setCheckingSession(false);
      router.refresh();

      // Se o router não trocar de tela, força uma navegação completa uma única vez.
      redirectTimer.current = window.setTimeout(() => {
        if (document.querySelector("[data-login-form]")) {
          window.location.replace("/");
        }
      }, 1500);
    } catch {
      setError("Não foi possível contatar o servidor. Verifique a conexão e tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  const busy = checkingSession || loading || user !== null;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-3 py-4 sm:px-6 sm:py-6">
      <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-indigo-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-sky-200/40 blur-3xl" />

      <div className="relative mx-auto w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-3 flex justify-end">
          <ThemeToggle />
        </div>

        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-lg shadow-indigo-600/20 sm:mb-6">
          <Container size={26} strokeWidth={1.8} />
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Gestão de Entregas</h1>
          <p className="mt-2 text-sm text-slate-500">Entre com sua conta para acessar o painel operacional.</p>
          {checkingSession && (
            <p className="mt-2 text-[11px] text-slate-400">Verificando sessão...</p>
          )}
          {user && <p className="mt-2 text-[11px] text-emerald-600">Sessão iniciada · abrindo painel...</p>}
        </div>

        <form data-login-form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="field-label">Usuário</span>
            <span className="relative block">
              <UserRound
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="field pl-9 text-base"
                type="text"
                name="username"
                autoComplete="username"
                placeholder="Seu usuário"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={busy}
                required
              />
            </span>
          </label>

          <label className="block">
            <span className="field-label">Senha</span>
            <span className="relative block">
              <LockKeyhole
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="field pl-9 text-base"
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="Sua senha"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={busy}
                required
              />
            </span>
          </label>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 shrink-0" size={16} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn-primary min-h-[44px] w-full py-2.5" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" size={16} /> : <ShieldCheck size={16} />}
            {checkingSession
              ? "Verificando..."
              : user
                ? "Abrindo painel..."
                : loading
                  ? "Entrando..."
                  : "Entrar"}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] text-slate-400">
          Acesso restrito. Sua sessão é protegida por cookie HttpOnly assinado no servidor.
        </p>
      </div>
    </main>
  );
}

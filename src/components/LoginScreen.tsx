"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Container, Loader2, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";

export default function LoginScreen() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  // No carregamento inicial, confirma a sessão sem cache e com timeout de segurança.
  // Se a requisição falhar ou demorar, o formulário é sempre liberado no finally.
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3000);

    void (async () => {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = (await response.json().catch(() => null)) as
          | { authenticated?: boolean }
          | null;
        if (active && response.ok && payload?.authenticated) {
          window.location.replace("/");
        }
      } catch {
        // Falha temporária de rede: permanece no formulário de login.
      } finally {
        window.clearTimeout(timeout);
        if (active) {
          setCheckingSession(false);
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || authenticated) return;

    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ username, password }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; authenticated?: boolean }
        | null;

      if (!response.ok || !payload?.authenticated) {
        const detail = typeof payload?.error === "string" ? payload.error.trim() : "";
        const status = response.status;

        if (detail) {
          setError(status ? `${detail} (HTTP ${status})` : detail);
        } else if (status === 401) {
          setError("Usuário ou senha inválidos (HTTP 401).");
        } else if (status >= 500) {
          setError(`Erro interno no servidor (HTTP ${status}). Tente novamente em instantes.`);
        } else if (status) {
          setError(`Não foi possível entrar (HTTP ${status}). Tente novamente.`);
        } else {
          setError("Não foi possível contatar o servidor. Verifique a conexão e tente novamente.");
        }
        return;
      }

      // Atualiza o estado imediatamente e faz uma navegação completa: isso
      // garante que o cookie recém-criado seja enviado na próxima requisição,
      // sem depender do cache do router do App Router.
      setAuthenticated(true);
      window.location.replace("/");
    } catch {
      setError("Não foi possível contatar o servidor. Verifique a conexão e tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-indigo-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-sky-200/40 blur-3xl" />

      <div className="relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white px-7 py-9 shadow-sm sm:px-10 sm:py-11">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-lg shadow-indigo-600/20">
          <Container size={26} strokeWidth={1.8} />
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Gestão de Entregas</h1>
          <p className="mt-2 text-sm text-slate-500">Entre com sua conta para acessar o painel operacional.</p>
          {checkingSession && (
            <p className="mt-2 text-[11px] text-slate-400">Verificando sessão...</p>
          )}
        </div>

        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="field-label">Usuário</span>
            <span className="relative block">
              <UserRound
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="field pl-9"
                type="text"
                name="username"
                autoComplete="username"
                placeholder="Seu usuário"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={checkingSession || loading || authenticated}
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
                className="field pl-9"
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="Sua senha"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={checkingSession || loading || authenticated}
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

          <button
            type="submit"
            className="btn-primary w-full py-2.5"
            disabled={checkingSession || loading || authenticated}
          >
            {checkingSession || loading || authenticated ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <ShieldCheck size={16} />
            )}
            {checkingSession ? "Verificando..." : loading ? "Entrando..." : authenticated ? "Redirecionando..." : "Entrar"}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] text-slate-400">
          Acesso restrito. Sua sessão é protegida por cookie HttpOnly assinado no servidor.
        </p>
      </div>
    </main>
  );
}

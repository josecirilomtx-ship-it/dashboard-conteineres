"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Container, Loader2, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";

export default function LoginScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; authenticated?: boolean }
        | null;

      if (!response.ok || !payload?.authenticated) {
        setError(payload?.error || "Não foi possível entrar. Tente novamente.");
        return;
      }

      router.refresh();
    } catch {
      setError("Não foi possível contatar o servidor. Tente novamente.");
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
                disabled={loading}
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
                disabled={loading}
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

          <button type="submit" className="btn-primary w-full py-2.5" disabled={loading}>
            {loading ? <Loader2 className="animate-spin" size={16} /> : <ShieldCheck size={16} />}
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>

        <p className="mt-6 text-center text-[11px] text-slate-400">
          Acesso restrito. Sua sessão é protegida por cookie HttpOnly assinado no servidor.
        </p>
      </div>
    </main>
  );
}

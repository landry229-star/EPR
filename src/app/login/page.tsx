"use client";

import Link from "next/link";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"magic-link" | "password">("magic-link");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  async function sendLoginLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");

    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "password") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.assign("/dashboard");
        return;
      }

      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo },
      });

      if (error) throw error;
      setStatus("sent");
      setMessage("Lien de connexion envoyé. Consultez votre adresse électronique.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Connexion impossible.");
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10 sm:px-6">
      <div className="mx-auto mb-4 max-w-6xl">
        <a href="/" className="inline-flex items-center gap-2 text-sm font-bold text-green-800 transition hover:text-green-950">
          <span aria-hidden="true">←</span>
          Retour à l’accueil
        </a>
      </div>
      <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-6xl items-center justify-center">
        <section className="grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl lg:grid-cols-[1.05fr_.95fr]">
          <div className="relative hidden min-h-[560px] flex-col justify-between overflow-hidden bg-[#073b2a] p-10 text-white lg:flex">
            <div className="absolute inset-0 opacity-10" aria-hidden="true">
              <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border-[44px] border-white" />
              <div className="absolute -bottom-28 -left-20 h-80 w-80 rounded-full border-[52px] border-white" />
            </div>
            <div className="relative flex items-center gap-3">
              <div className="flex h-12 w-12 items-center overflow-hidden rounded-full border-2 border-white/70">
                <span className="h-full w-1/3 bg-green-600" /><span className="h-full w-1/3 bg-yellow-400" /><span className="h-full w-1/3 bg-red-600" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[.22em] text-emerald-100">EPR Manager</p>
                <p className="text-sm text-white/70">Espaces institutionnels</p>
              </div>
            </div>
            <div className="relative max-w-md">
              <p className="text-sm font-semibold uppercase tracking-[.18em] text-yellow-300">Ensemble – PROGRÈS – RÉUSSITE</p>
              <h1 className="mt-5 text-4xl font-bold leading-tight">Votre espace de travail institutionnel</h1>
              <p className="mt-5 text-base leading-7 text-emerald-50/80">Accédez aux projets, aux opérations autorisées et aux informations selon vos rôles et périmètres.</p>
            </div>
            <p className="relative text-xs text-emerald-100/60">Plateforme centralisée · Accès contrôlé · Traçabilité</p>
          </div>

          <div className="flex min-h-[560px] flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
            <div className="mb-10 lg:hidden">
              <p className="text-xs font-bold uppercase tracking-[.18em] text-green-800">EPR Manager</p>
              <h1 className="mt-2 text-2xl font-bold text-slate-950">Connexion sécurisée</h1>
            </div>
            <h2 className="hidden text-3xl font-bold text-slate-950 lg:block">Connexion</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Connectez-vous par lien temporaire ou avec les identifiants d’un compte de démonstration.</p>

            <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1" aria-label="Mode de connexion">
              <button type="button" onClick={() => { setMode("magic-link"); setStatus("idle"); setMessage(""); }} className={`h-10 rounded-lg text-sm font-bold ${mode === "magic-link" ? "bg-white text-green-800 shadow-sm" : "text-slate-600"}`}>Lien e-mail</button>
              <button type="button" onClick={() => { setMode("password"); setStatus("idle"); setMessage(""); }} className={`h-10 rounded-lg text-sm font-bold ${mode === "password" ? "bg-white text-green-800 shadow-sm" : "text-slate-600"}`}>Mot de passe</button>
            </div>

            <form onSubmit={sendLoginLink} className="mt-6 space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-800">Adresse électronique</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nom@organisation.org"
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-950 outline-none transition focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
                />
              </label>
              {mode === "password" && (
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-800">Mot de passe</span>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-950 outline-none transition focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
                  />
                </label>
              )}
              <button
                type="submit"
                disabled={status === "sending"}
                className="h-12 w-full rounded-xl bg-green-800 text-sm font-bold text-white shadow-sm transition hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === "sending" ? "Connexion en cours…" : mode === "password" ? "Se connecter" : "Recevoir le lien de connexion"}
              </button>
            </form>

            {message && (
              <div className={`mt-5 rounded-xl border px-4 py-3 text-sm ${status === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`} role="status">
                {message}
              </div>
            )}

            <div className="mt-8 border-t border-slate-200 pt-5">
              <p className="text-xs leading-5 text-slate-500">Pas encore membre ?</p>
              <Link href="/inscription" className="mt-2 inline-block text-sm font-bold text-green-800 hover:text-green-950">
                Envoyer une demande d’inscription
              </Link>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">Votre accès est personnel et soumis aux rôles, périmètres et durées attribués.</p>
          </div>
        </section>
      </div>
    </main>
  );
}

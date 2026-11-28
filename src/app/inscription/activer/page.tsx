"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const activationErrors: Record<string, string> = {
  confirmation: "Le lien doit confirmer votre adresse électronique. Demandez un nouveau lien si nécessaire.",
  "not-approved": "Aucune demande approuvée ne correspond à cette adresse. Contactez l’Organisateur général.",
  activation: "L’activation n’a pas abouti. Demandez un nouveau lien ou contactez l’Organisateur général.",
};

export default function ActivateMembershipPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get("error");
    if (error && activationErrors[error]) {
      setStatus("error");
      setMessage(activationErrors[error]);
    }
  }, []);

  async function sendActivationLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");

    try {
      const response = await fetch("/inscription/activer/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Activation impossible.");

      setStatus("sent");
      setMessage("Si une demande approuvée correspond à cet email, un lien de création/connexion vient d’être envoyé.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Activation impossible.");
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-md">
        <Link href="/" className="text-sm font-bold text-green-800">← Retour à l’accueil</Link>

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Compte membre</p>
          <h1 className="mt-3 text-3xl font-bold">Activer mon accès</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">Utilisez exactement l’adresse approuvée par l’Organisateur général. Après confirmation du lien reçu, votre compte Supabase et votre rôle membre seront activés.</p>

          <form onSubmit={sendActivationLink} className="mt-7">
            <label>
              <span className="mb-2 block text-sm font-semibold">Adresse électronique approuvée</span>
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className="h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10"
              />
            </label>
            <button type="submit" disabled={status === "sending"} className="mt-5 h-12 w-full rounded-xl bg-green-800 text-sm font-bold text-white disabled:opacity-60">
              {status === "sending" ? "Envoi en cours…" : "Recevoir le lien d’accès"}
            </button>
          </form>

          {message && (
            <div role="status" className={`mt-5 rounded-xl border px-4 py-3 text-sm ${status === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
              {message}
            </div>
          )}

          <p className="mt-6 text-xs leading-5 text-slate-500">Le lien est temporaire. Le rôle membre est attribué uniquement après confirmation de l’adresse approuvée.</p>
        </section>
      </div>
    </main>
  );
}

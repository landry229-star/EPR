"use client";

import Link from "next/link";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function MembershipRegistrationPage() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");

    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      const supabase = createSupabaseBrowserClient();
      const fullName = String(data.get("fullName") ?? "").trim();
      const email = String(data.get("email") ?? "").trim().toLowerCase();
      const phone = String(data.get("phone") ?? "").trim();
      const profession = String(data.get("profession") ?? "").trim();
      const motivation = String(data.get("motivation") ?? "").trim();
      const consent = data.get("consent") === "on";

      if (!fullName || !email || !phone || !motivation || !consent) {
        throw new Error("Veuillez remplir tous les champs obligatoires et accepter le traitement de la demande.");
      }

      const organizationId = process.env.NEXT_PUBLIC_EPR_ORGANIZATION_ID;
      if (!organizationId) throw new Error("L’identifiant de l’organisation n’est pas configuré.");

      const { error } = await supabase.schema("identity").from("membership_requests").insert({
        organization_id: organizationId,
        full_name: fullName,
        email,
        phone,
        profession: profession || null,
        motivation,
        consent_accepted: true,
        status: "soumise",
      });

      if (error) throw error;

      form.reset();
      setStatus("sent");
      setMessage("Votre demande d’adhésion a été envoyée. Elle sera examinée par l’Organisateur général.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "La demande n’a pas pu être envoyée.");
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f7f3] text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="Retour à l’accueil">
            <span className="flex h-10 w-10 overflow-hidden rounded-full border-2 border-green-900" aria-hidden="true">
              <span className="h-full w-1/3 bg-green-700" />
              <span className="h-full w-1/3 bg-yellow-400" />
              <span className="h-full w-1/3 bg-red-600" />
            </span>
            <span>
              <span className="block text-sm font-bold">EPR Manager</span>
              <span className="block text-[10px] font-bold uppercase tracking-[.14em] text-slate-500">Adhésion</span>
            </span>
          </Link>
          <Link href="/login" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
            Se connecter
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[.72fr_1.28fr] lg:py-16">
        <aside className="h-fit rounded-3xl bg-[#073b2a] p-7 text-white lg:sticky lg:top-8">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-yellow-300">Rejoindre l’organisation</p>
          <h1 className="mt-4 text-3xl font-bold leading-tight">Demande d’inscription membre</h1>
          <p className="mt-4 text-sm leading-7 text-emerald-50/75">Votre demande sera vérifiée avant toute attribution du rôle membre EPR.</p>

          <ol className="mt-8 space-y-5">
            {[["1", "Envoyer", "Complétez vos informations."], ["2", "Vérifier", "L’Organisateur général examine la demande."], ["3", "Activer", "Un rôle membre est attribué après validation."]].map(([number, title, text]) => (
              <li key={number} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-yellow-300 text-xs font-extrabold text-green-950">{number}</span>
                <div>
                  <p className="text-sm font-bold">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-50/65">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Formulaire d’adhésion</p>
            <h2 className="mt-2 text-2xl font-bold">Vos informations</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Tous les champs marqués d’une étoile sont obligatoires.</p>
          </div>

          <form onSubmit={submitRequest} className="mt-8 grid gap-5 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="mb-2 block text-sm font-semibold">Nom complet *</span>
              <input name="fullName" required autoComplete="name" className="h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
            </label>

            <label>
              <span className="mb-2 block text-sm font-semibold">Adresse électronique *</span>
              <input name="email" type="email" required autoComplete="email" className="h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
            </label>

            <label>
              <span className="mb-2 block text-sm font-semibold">Téléphone *</span>
              <input name="phone" type="tel" required autoComplete="tel" className="h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
            </label>

            <label className="sm:col-span-2">
              <span className="mb-2 block text-sm font-semibold">Profession ou domaine d’activité</span>
              <input name="profession" className="h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
            </label>

            <label className="sm:col-span-2">
              <span className="mb-2 block text-sm font-semibold">Motivation *</span>
              <textarea name="motivation" required rows={5} className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" placeholder="Expliquez pourquoi vous souhaitez rejoindre l’organisation." />
            </label>

            <label className="sm:col-span-2 flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <input name="consent" type="checkbox" required className="mt-1 h-4 w-4 accent-green-800" />
              <span className="text-sm leading-6 text-slate-600">J’accepte que ces informations soient utilisées pour examiner ma demande d’adhésion.</span>
            </label>

            <button type="submit" disabled={status === "sending"} className="h-12 rounded-xl bg-green-800 text-sm font-bold text-white transition hover:bg-green-900 disabled:opacity-60 sm:col-span-2">
              {status === "sending" ? "Envoi en cours…" : "Envoyer ma demande"}
            </button>

            {message && (
              <div role="status" className={`sm:col-span-2 rounded-xl border px-4 py-3 text-sm ${status === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                {message}
              </div>
            )}
          </form>
        </section>
      </div>
    </main>
  );
}

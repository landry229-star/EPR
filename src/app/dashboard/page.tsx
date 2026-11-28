import Link from "next/link";
import { redirect } from "next/navigation";
import { getAvailableSpaces, type AvailableSpace } from "@/lib/spaces";

export const dynamic = "force-dynamic";

function spaceHref(space: AvailableSpace): string {
  const query = new URLSearchParams({
    role: space.roleCode,
    scope: space.scopeType,
    id: space.scopeId,
  });
  return `/dashboard/space?${query.toString()}`;
}

export default async function DashboardPage() {
  const { userEmail, displayName, spaces, error } = await getAvailableSpaces();

  if (!error && spaces.length === 1) {
    redirect(spaceHref(spaces[0]));
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 overflow-hidden rounded-full border border-slate-200" aria-hidden="true">
              <span className="h-full w-1/3 bg-green-700" />
              <span className="h-full w-1/3 bg-yellow-400" />
              <span className="h-full w-1/3 bg-red-600" />
            </div>
            <div>
              <p className="text-sm font-bold">EPR Manager</p>
              <p className="text-xs text-slate-500">Sélection de votre espace</p>
            </div>
          </div>
          <form action="/auth/signout" method="post">
            <button type="submit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
              Déconnexion
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-3xl bg-[#073b2a] px-6 py-8 text-white sm:px-8">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-yellow-300">Rôle et contexte</p>
          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Bonjour, {displayName}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50/80">
            Choisissez une fonction et son périmètre. Chaque espace présente une navigation distincte ; vos accès restent vérifiés côté serveur.
          </p>
        </section>

        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Impossible de vérifier vos rôles et périmètres pour le moment. Rechargez la page ou contactez l’administrateur.
          </p>
        )}

        {!error && spaces.length === 0 && (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
            <h2 className="font-bold">Aucun espace actif</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Aucun rôle valide n’est associé à ce compte. Contactez l’Organisateur général pour vérifier votre attribution.
            </p>
          </section>
        )}

        {!error && spaces.length > 1 && (
          <section className="mt-8">
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Espaces disponibles</p>
              <h2 className="mt-1 text-xl font-bold">Choisir un espace de travail</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {spaces.map((space) => (
                <Link
                  key={`${space.roleCode}:${space.scopeType}:${space.scopeId}`}
                  href={spaceHref(space)}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-green-700 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800"
                >
                  <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">{space.roleLabel}</p>
                  <h3 className="mt-3 text-lg font-bold">{space.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{space.summary}</p>
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold text-slate-500">Périmètre</p>
                    <p className="mt-1 font-semibold text-slate-800">{space.scopeLabel}</p>
                    <p className="mt-1 text-xs capitalize text-slate-500">{space.scopeType}</p>
                  </div>
                  <span className="mt-5 inline-flex font-bold text-green-800 group-hover:underline">Ouvrir cet espace →</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Compte connecté</p>
          <p className="mt-2 break-all text-sm font-semibold text-slate-800">{userEmail}</p>
        </section>
      </div>
    </main>
  );
}

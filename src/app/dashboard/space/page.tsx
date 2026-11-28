import Link from "next/link";
import { getAvailableSpaces, type AvailableSpace } from "@/lib/spaces";
import {
  getSpaceModules,
  type SpaceRoleCode,
} from "@/modules/spaces/domain/spaces";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  role?: string;
  scope?: string;
  id?: string;
}>;

function matchesSpace(
  space: AvailableSpace,
  role: string | undefined,
  scope: string | undefined,
  id: string | undefined,
): boolean {
  return space.roleCode === role && space.scopeType === scope && space.scopeId === id;
}

export default async function RoleSpacePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const result = await getAvailableSpaces();
  const selectedSpace = result.spaces.find((space) =>
    matchesSpace(space, params.role, params.scope, params.id),
  );

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="text-sm font-bold text-green-800 hover:underline">
            ← Changer d’espace
          </Link>
          <form action="/auth/signout" method="post">
            <button type="submit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Déconnexion
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {result.error ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Votre espace n’a pas pu être vérifié. Revenez au sélecteur et réessayez.
          </p>
        ) : !selectedSpace ? (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h1 className="text-xl font-bold text-amber-950">Espace indisponible</h1>
            <p className="mt-2 text-sm leading-6 text-amber-900">
              Ce rôle ou ce périmètre n’est pas attribué à votre compte, ou son attribution a expiré.
            </p>
            <Link href="/dashboard" className="mt-5 inline-flex rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white hover:bg-green-900">
              Revenir à la sélection
            </Link>
          </section>
        ) : (
          <RoleSpaceContent space={selectedSpace} displayName={result.displayName} />
        )}
      </div>
    </main>
  );
}

function RoleSpaceContent({
  space,
  displayName,
}: {
  space: AvailableSpace;
  displayName: string;
}) {
  const roleCode: SpaceRoleCode = space.roleCode;
  const modules = getSpaceModules(roleCode, space.scopeType);
  const availableCount = modules.filter((module) => module.href !== null).length;

  return (
    <>
      <section className="overflow-hidden rounded-3xl bg-[#073b2a] px-6 py-8 text-white sm:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-yellow-300">{space.roleLabel}</p>
            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{space.title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50/80">
              Bonjour {displayName}. {space.summary}
            </p>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 sm:min-w-64">
            <p className="text-xs font-semibold text-emerald-100">Contexte actif</p>
            <p className="mt-1 font-bold">{space.scopeLabel}</p>
            <p className="mt-1 text-xs capitalize text-emerald-100">{space.scopeType}</p>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Navigation de l’espace</p>
            <h2 className="mt-1 text-xl font-bold">Vos outils et parcours</h2>
          </div>
          <p className="text-sm text-slate-500">{availableCount} module(s) actuellement ouvert(s)</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((module) => {
            const href = module.href === "/dashboard/presidency"
              ? `/dashboard/presidency?organizationId=${encodeURIComponent(space.scopeId)}`
              : module.href === "/dashboard/presidency/reports"
                ? `/dashboard/presidency/reports?organizationId=${encodeURIComponent(space.scopeId)}`
              : module.href === "/dashboard/vice-presidency"
                ? `/dashboard/vice-presidency?editionId=${encodeURIComponent(space.scopeId)}`
                : module.href?.startsWith("/dashboard/vice-presidency/")
                  ? `${module.href}?editionId=${encodeURIComponent(space.scopeId)}`
                : module.href?.startsWith("/dashboard/secretariat")
                  ? `${module.href}?organizationId=${encodeURIComponent(space.scopeId)}`
                : module.href?.startsWith("/dashboard/treasury")
                  ? `${module.href}?editionId=${encodeURIComponent(space.scopeId)}`
                : module.href;
            const content = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-sm font-bold text-green-800">
                    {module.title.slice(0, 1)}
                  </span>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${href ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                    {href ? "Disponible" : "À développer"}
                  </span>
                </div>
                <h3 className="mt-5 font-bold text-slate-950">{module.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{module.description}</p>
                {href && <span className="mt-4 inline-flex text-sm font-bold text-green-800">Ouvrir le module →</span>}
              </>
            );

            return href ? (
              <Link
                key={module.id}
                href={href}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-green-700 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800"
              >
                {content}
              </Link>
            ) : (
              <article key={module.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                {content}
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-5">
        <h2 className="text-sm font-bold text-blue-950">Protection des accès</h2>
        <p className="mt-2 text-sm leading-6 text-blue-900/80">
          Les modules disponibles revérifient vos droits et leur périmètre côté serveur. Choisir un espace ne crée ni permission supplémentaire ni accès aux données d’un autre rôle.
        </p>
      </section>
    </>
  );
}

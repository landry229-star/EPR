import Link from "next/link";
import { redirect } from "next/navigation";
import { getAvailableSpaces, type AvailableSpace } from "@/lib/spaces";
import {
  getWorkspaceDashboardHref,
  getWorkspaceDashboardPath,
} from "@/lib/workspace-navigation";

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
  const selectedDashboardPath = selectedSpace
    ? getWorkspaceDashboardPath(selectedSpace.roleCode, selectedSpace.scopeType)
    : null;

  if (selectedSpace && selectedDashboardPath) {
    redirect(getWorkspaceDashboardHref(selectedSpace));
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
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
  return (
    <>
      <section className="overflow-hidden rounded-3xl bg-[#0F172A] px-6 py-8 text-white sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-300">{space.roleLabel}</p>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Bonjour, {displayName}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{space.summary}</p>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <article className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-blue-700">Vue d’ensemble</p>
          <h2 className="mt-2 text-lg font-bold text-slate-950">{space.title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Le tableau de bord métier de cet espace n’est pas encore configuré. Les modules accessibles restent disponibles dans la navigation latérale.
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Périmètre actif</p>
          <p className="mt-3 font-bold text-slate-950">{space.scopeLabel}</p>
          <p className="mt-1 text-sm capitalize text-slate-500">{space.scopeType}</p>
        </article>
      </section>

      <p className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-950">
        Les autorisations sont vérifiées sur chaque module et chaque action. Le choix de cet espace ne donne pas accès aux données d’un autre périmètre.
      </p>
    </>
  );
}

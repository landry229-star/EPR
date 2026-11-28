import Link from "next/link";
import { getPresidencyHref, getPresidencySpace } from "@/lib/presidency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PresidencyAccessState, PresidencyNavigation, PresidencyPageHeading } from "../navigation";

export const dynamic = "force-dynamic";

type Project = { id: string; name: string; reference: string; status: string; created_at: string };
type Edition = { id: string; project_id: string; name: string; reference: string; status: string; starts_at: string | null; ends_at: string | null };

const projectLabels: Record<string, string> = {
  brouillon: "Brouillon",
  preparation: "En préparation",
  active: "Actif",
  suspendu: "Suspendu",
  termine: "Terminé",
  cloture_attente: "Clôture à examiner",
  cloture: "Clôturé",
  archive: "Archivé",
};
const editionLabels: Record<string, string> = {
  brouillon: "Brouillon",
  preparation: "En préparation",
  active: "Active",
  suspendue: "Suspendue",
  terminee_attente_cloture: "Clôture à examiner",
  cloturee: "Clôturée",
  archivee: "Archivée",
};

export default async function PresidencyProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string; status?: string }>;
}) {
  const params = await searchParams;
  const access = await getPresidencySpace(params.organizationId);
  if (access.error || !access.space) return <PresidencyAccessState error={Boolean(access.error)} />;
  const space = access.space;
  const supabase = await createSupabaseServerClient();
  let projectsQuery = supabase.schema("projects").from("projects")
    .select("id, name, reference, status, created_at")
    .eq("organization_id", space.scopeId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (params.status && Object.hasOwn(projectLabels, params.status)) projectsQuery = projectsQuery.eq("status", params.status);
  const { data: projectRows, error: projectsError } = await projectsQuery;
  const projects = (projectRows ?? []) as Project[];
  const projectIds = projects.map((project) => project.id);
  let editions: Edition[] = [];
  let editionsError = false;
  if (!projectsError && projectIds.length) {
    const result = await supabase.schema("projects").from("editions")
      .select("id, project_id, name, reference, status, starts_at, ends_at")
      .in("project_id", projectIds)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    editionsError = Boolean(result.error);
    editions = (result.data ?? []) as Edition[];
  }
  const editionsByProject = new Map<string, Edition[]>();
  for (const edition of editions) {
    const group = editionsByProject.get(edition.project_id) ?? [];
    group.push(edition);
    editionsByProject.set(edition.project_id, group);
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <PageTop organizationId={space.scopeId} />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PresidencyPageHeading
          eyebrow="PRE-04 · Activité opérationnelle"
          title="Projets et éditions"
          description={`Suivi en lecture seule des projets et éditions de ${space.scopeLabel}. Les transitions qui nécessitent un vote restent exécutées par leur workflow collectif.`}
        />
        <PresidencyNavigation organizationId={space.scopeId} activePath="/dashboard/presidency/projects" />
        {(projectsError || editionsError) && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Les projets ou éditions n’ont pas pu être chargés complètement. Les résultats partiels sont masqués.
          </p>
        )}
        <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <input type="hidden" name="organizationId" value={space.scopeId} />
          <label className="grid gap-1 text-sm font-semibold">État du projet
            <select name="status" defaultValue={params.status ?? ""} className="rounded-lg border border-slate-300 px-3 py-2">
              <option value="">Tous les états</option>
              {Object.entries(projectLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Filtrer</button>
        </form>

        <section className="mt-5 space-y-4">
          {projectsError || editionsError ? <ErrorState /> : projects.length ? projects.map((project) => (
            <article key={project.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-green-800">{project.reference}</p>
                  <h2 className="mt-1 text-lg font-bold">{project.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">Créé le {new Date(project.created_at).toLocaleDateString("fr-FR")}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{projectLabels[project.status] ?? project.status}</span>
              </div>
              <div className="p-5">
                <h3 className="text-sm font-bold">Éditions</h3>
                {editionsByProject.get(project.id)?.length ? (
                  <ul className="mt-3 grid gap-3 md:grid-cols-2">
                    {editionsByProject.get(project.id)!.map((edition) => (
                      <li key={edition.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap justify-between gap-2">
                          <div><p className="font-semibold">{edition.name}</p><p className="mt-1 text-xs text-slate-500">{edition.reference}</p></div>
                          <span className="h-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold">{editionLabels[edition.status] ?? edition.status}</span>
                        </div>
                        {(edition.starts_at || edition.ends_at) && (
                          <p className="mt-3 text-xs text-slate-600">
                            {edition.starts_at ? new Date(edition.starts_at).toLocaleDateString("fr-FR") : "Début non défini"}
                            {" – "}
                            {edition.ends_at ? new Date(edition.ends_at).toLocaleDateString("fr-FR") : "Fin non définie"}
                          </p>
                        )}
                        <Link
                          href={`${getPresidencyHref("/dashboard/presidency/cases", space.scopeId)}&sourceType=edition&sourceId=${encodeURIComponent(edition.id)}`}
                          className="mt-3 inline-flex text-xs font-bold text-green-800 hover:underline"
                        >
                          Signaler un blocage lié →
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm text-slate-500">Aucune édition visible.</p>}
                <Link
                  href={`${getPresidencyHref("/dashboard/presidency/cases", space.scopeId)}&sourceType=project&sourceId=${encodeURIComponent(project.id)}`}
                  className="mt-4 inline-flex text-sm font-bold text-green-800 hover:underline"
                >
                  Ouvrir un dossier d’arbitrage →
                </Link>
              </div>
            </article>
          )) : <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Aucun projet visible dans ce périmètre.</p>}
        </section>
      </div>
    </main>
  );
}

function PageTop({ organizationId }: { organizationId: string }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link href={`/dashboard/space?role=PRES&scope=organization&id=${encodeURIComponent(organizationId)}`} className="text-sm font-bold text-green-800 hover:underline">← Espace Présidence</Link>
        <form action="/auth/signout" method="post"><button type="submit" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">Déconnexion</button></form>
      </div>
    </header>
  );
}

function ErrorState() {
  return <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">Les projets et éditions n’ont pas pu être chargés.</p>;
}

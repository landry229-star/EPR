import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

const statusLabels: Record<string, string> = {
  brouillon: "Brouillon",
  preparation: "Préparation",
  active: "Active",
  suspendue: "Suspendue",
  terminee_attente_cloture: "En attente de clôture",
  cloturee: "Clôturée",
  archivee: "Archivée",
};

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error: actionError } = await searchParams;
  let projects: Array<{ id: string; reference: string; name: string; status: string }> = [];
  let editions: Array<{ id: string; reference: string; name: string; status: string; project_id: string }> = [];
  let canCreateProject = false;
  let loadError = false;

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) loadError = true;
    if (!userData.user) redirect("/login");

    const { data: profile, error: profileError } = await supabase
      .schema("identity")
      .from("profiles")
      .select("id, organization_id")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();

    if (profileError) loadError = true;
    if (profile) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: organizerRole, error: roleError } = await supabase
        .schema("identity")
        .from("user_roles")
        .select("id")
        .eq("profile_id", profile.id)
        .eq("role_code", "ORG")
        .eq("scope_type", "organization")
        .eq("scope_id", profile.organization_id)
        .is("deleted_at", null)
        .lte("valid_from", today)
        .or(`valid_until.is.null,valid_until.gte.${today}`)
        .limit(1)
        .maybeSingle();

      if (roleError) loadError = true;
      canCreateProject = Boolean(organizerRole);
    }

    const { data: projectRows, error: projectError } = await supabase
      .schema("projects")
      .from("projects")
      .select("id, reference, name, status")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (projectError) loadError = true;
    else projects = projectRows ?? [];

    const { data: editionRows, error: editionError } = await supabase
      .schema("projects")
      .from("editions")
      .select("id, reference, name, status, project_id")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (editionError) loadError = true;
    else editions = editionRows ?? [];
  } catch {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="text-sm font-bold text-green-800">← Tableau de bord</Link>
          {canCreateProject && (
            <Link href="/dashboard/projects/new" className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white hover:bg-green-900">
              Nouveau projet
            </Link>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Gestion opérationnelle</p>
          <h1 className="mt-2 text-3xl font-bold">Projets & éditions</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Les données affichées sont filtrées par le compte connecté, les rôles actifs et les politiques RLS.</p>
        </section>

        {actionError && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {actionError === "invalid"
              ? "Le projet n’a pas pu être créé. Vérifiez les informations saisies."
              : actionError === "forbidden"
                ? "Vous n’êtes pas autorisé à créer un projet dans cette organisation."
                : actionError === "duplicate"
                  ? "La référence du projet existe déjà dans cette organisation."
                  : "Le projet n’a pas pu être enregistré. Réessayez."}
          </p>
        )}
        {loadError && (
          <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Certaines données ou permissions n’ont pas pu être chargées. Rechargez la page ou contactez l’administrateur.
          </p>
        )}

        <section className="mt-8 grid gap-4 lg:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Projets visibles</p>
            <p className="mt-3 text-3xl font-bold">{projects.length}</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Éditions visibles</p>
            <p className="mt-3 text-3xl font-bold">{editions.length}</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Éditions actives</p>
            <p className="mt-3 text-3xl font-bold">{editions.filter((edition) => edition.status === "active").length}</p>
          </article>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-bold">Projets</h2>
          </div>
          {projects.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="font-semibold text-slate-800">{loadError ? "Les projets n’ont pas pu être chargés" : "Aucun projet visible"}</p>
              <p className="mt-2 text-sm text-slate-500">{loadError ? "Réessayez plus tard ou contactez l’administrateur." : "Cette vue peut être vide si aucun rôle actif n’autorise l’accès au périmètre."}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {projects.map((project) => (
                <Link key={project.id} href={`/dashboard/projects/${project.id}`} className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50">
                  <div>
                    <p className="font-bold text-slate-900">{project.name}</p>
                    <p className="mt-1 text-xs text-slate-500">Référence {project.reference}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{statusLabels[project.status] ?? project.status}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-bold">Éditions</h2>
          </div>
          {editions.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">{loadError ? "Les éditions n’ont pas pu être chargées." : "Aucune édition visible."}</div>
          ) : (
            <div className="grid gap-px bg-slate-100 sm:grid-cols-2 lg:grid-cols-3">
              {editions.map((edition) => (
                <article key={edition.id} className="bg-white p-5">
                  <p className="text-xs font-bold text-green-800">{edition.reference}</p>
                  <h3 className="mt-2 font-bold">{edition.name}</h3>
                  <p className="mt-3 text-sm text-slate-500">{statusLabels[edition.status] ?? edition.status}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const statusLabels: Record<string, string> = {
  brouillon: "Brouillon",
  preparation: "Préparation",
  active: "Active",
  suspendue: "Suspendue",
  terminee_attente_cloture: "En attente de clôture",
  cloturee: "Clôturée",
  archivee: "Archivée",
};

const errorMessages: Record<string, string> = {
  invalid: "Veuillez saisir une référence et un nom d’édition valides.",
  forbidden: "Vous n’êtes pas autorisé à créer une édition dans ce projet.",
  duplicate: "Cette référence existe déjà dans ce projet.",
  server: "L’édition n’a pas pu être enregistrée. Réessayez.",
};

export default async function ProjectDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const projectIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!projectIdPattern.test(id)) notFound();

  let project: { id: string; reference: string; name: string; status: string } | null = null;
  let editions: Array<{ id: string; reference: string; name: string; status: string }> = [];
  let canCreateEdition = false;
  let loadError = false;

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) loadError = true;
    if (!userData.user) redirect("/login");

    const { data: projectRow, error: projectError } = await supabase
      .schema("projects")
      .from("projects")
      .select("id, reference, name, status")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();

    if (projectError) loadError = true;
    project = projectRow;

    if (!projectRow) {
      if (loadError) {
        project = null;
      } else {
        notFound();
      }
    } else {
      const { data: editionRows, error: editionsError } = await supabase
        .schema("projects")
        .from("editions")
        .select("id, reference, name, status")
        .eq("project_id", id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (editionsError) loadError = true;
      else editions = editionRows ?? [];

      const { data: profile, error: profileError } = await supabase
        .schema("identity")
        .from("profiles")
        .select("id")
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
          .eq("scope_type", "project")
          .eq("scope_id", id)
          .is("deleted_at", null)
          .lte("valid_from", today)
          .or(`valid_until.is.null,valid_until.gte.${today}`)
          .limit(1)
          .maybeSingle();

        if (roleError) loadError = true;
        canCreateEdition = Boolean(organizerRole);
      }
    }
  } catch {
    redirect("/login");
  }

  if (!project && !loadError) notFound();

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/dashboard/projects" className="text-sm font-bold text-green-800">← Projets & éditions</Link>
          {canCreateEdition && (
            <Link href="#nouvelle-edition" className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white hover:bg-green-900">
              Nouvelle édition
            </Link>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {project ? (
          <section>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Projet {project.reference}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold">{project.name}</h1>
              <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700">{statusLabels[project.status] ?? project.status}</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">Les éditions de ce projet sont visibles selon vos rôles actifs et le périmètre attribué.</p>
          </section>
        ) : (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Les informations du projet n’ont pas pu être chargées.
          </p>
        )}

        {query.error && errorMessages[query.error] && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {errorMessages[query.error]}
          </p>
        )}

        {loadError && (
          <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Certaines données ou permissions n’ont pas pu être chargées. Rechargez la page ou contactez l’administrateur.
          </p>
        )}

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-bold">Éditions</h2>
          </div>
          {editions.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              {loadError ? "Les éditions n’ont pas pu être chargées." : "Aucune édition visible pour ce projet."}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {editions.map((edition) => (
                <article key={edition.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="font-bold">{edition.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{edition.reference}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{statusLabels[edition.status] ?? edition.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>

        {canCreateEdition && (
          <section id="nouvelle-edition" className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Organisateur du projet</p>
            <h2 className="mt-2 text-xl font-bold">Créer une édition</h2>
            <p className="mt-2 text-sm text-slate-600">Une édition commence en brouillon. Son lancement nécessite les validations prévues.</p>
            <form action="/dashboard/projects/editions/create" method="post" className="mt-5 grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="projectId" value={id} />
              <label>
                <span className="mb-2 block text-sm font-semibold">Référence</span>
                <input name="reference" required maxLength={64} autoComplete="off" placeholder="TD-2027-1" className="h-11 w-full rounded-xl border border-slate-300 px-3 uppercase outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
              </label>
              <label>
                <span className="mb-2 block text-sm font-semibold">Nom de l’édition</span>
                <input name="name" required maxLength={160} autoComplete="off" placeholder="Première édition" className="h-11 w-full rounded-xl border border-slate-300 px-3 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
              </label>
              <button type="submit" className="h-11 rounded-xl bg-green-800 px-5 text-sm font-bold text-white hover:bg-green-900 sm:col-span-2 sm:justify-self-end">
                Créer l’édition en brouillon
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}

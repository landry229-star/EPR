import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const statusLabels: Record<string, string> = {
  brouillon: "Brouillon",
  active: "Active",
  cloturee: "Clôturée",
  publiee: "Publiée",
  archivee: "Archivée",
};

export default async function PedagogyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  let assessments: Array<{ id: string; title: string; status: string; edition_id: string; group_id: string }> = [];
  let editions: Array<{ id: string; name: string; reference: string }> = [];
  let groups: Array<{ id: string; name: string; edition_id: string }> = [];
  let canManage = false;

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) redirect("/login");

    const { data: profile } = await supabase
      .schema("identity")
      .from("profiles")
      .select("id")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();

    if (profile) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: roles } = await supabase
        .schema("identity")
        .from("user_roles")
        .select("scope_type, scope_id")
        .eq("profile_id", profile.id)
        .in("role_code", ["ORG", "ENC_I", "ENC_E"])
        .is("deleted_at", null)
        .lte("valid_from", today)
        .or(`valid_until.is.null,valid_until.gte.${today}`);

      const roleRows = roles ?? [];
      const editionIds = [...new Set(roleRows.filter((role) => role.scope_type === "edition").map((role) => role.scope_id))];
      const groupIds = [...new Set(roleRows.filter((role) => role.scope_type === "group").map((role) => role.scope_id))];
      canManage = editionIds.length > 0;

      if (editionIds.length) {
        const { data: editionRows } = await supabase
          .schema("projects").from("editions").select("id, name, reference")
          .in("id", editionIds).is("deleted_at", null);
        editions = editionRows ?? [];

        const { data: groupRows } = await supabase
          .schema("projects").from("groups").select("id, name, edition_id")
          .in("edition_id", editionIds).is("deleted_at", null);
        groups = groupRows ?? [];
      }

      if (groupIds.length) {
        const { data: groupRows } = await supabase
          .schema("projects").from("groups").select("id, name, edition_id")
          .in("id", groupIds).is("deleted_at", null);
        const assignedGroups = groupRows ?? [];
        groups = [...new Map([...groups, ...assignedGroups].map((group) => [group.id, group])).values()];

        const assignedEditionIds = [...new Set(assignedGroups.map((group) => group.edition_id))];
        if (assignedEditionIds.length) {
          const { data: editionRows } = await supabase
            .schema("projects").from("editions").select("id, name, reference")
            .in("id", assignedEditionIds).is("deleted_at", null);
          editions = [...new Map([...editions, ...(editionRows ?? [])].map((edition) => [edition.id, edition])).values()];
        }
      }
    }

    const { data: assessmentRows } = await supabase
      .schema("pedagogy").from("assessments")
      .select("id, title, status, edition_id, group_id")
      .is("deleted_at", null).order("created_at", { ascending: false });
    assessments = assessmentRows ?? [];
  } catch {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="text-sm font-bold text-green-800">← Tableau de bord</Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-sky-700">Activités pédagogiques</p>
          <h1 className="mt-2 text-3xl font-bold">Pédagogie</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Évaluations, résultats et publications sont séparés selon le rôle et le périmètre.</p>
        </section>

        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error === "invalid" ? "Veuillez saisir un titre, une édition et un groupe." : "L’évaluation n’a pas pu être créée."}
          </p>
        )}

        {canManage && editions.length > 0 && groups.length > 0 && (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Organisateur de l’édition</p>
            <h2 className="mt-2 text-xl font-bold">Préparer une évaluation</h2>
            <form action="/dashboard/pedagogy/create" method="post" className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="mb-2 block text-sm font-semibold">Titre</span>
                <input name="title" required maxLength={160} placeholder="Évaluation de mathématiques" className="h-11 w-full rounded-xl border border-slate-300 px-3 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
              </label>
              <label>
                <span className="mb-2 block text-sm font-semibold">Édition</span>
                <select name="editionId" required defaultValue="" className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3">
                  <option value="" disabled>Choisir une édition</option>
                  {editions.map((edition) => <option key={edition.id} value={edition.id}>{edition.name}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-2 block text-sm font-semibold">Groupe</span>
                <select name="groupId" required defaultValue="" className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3">
                  <option value="" disabled>Choisir un groupe</option>
                  {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                </select>
              </label>
              <button type="submit" className="h-11 rounded-xl bg-green-800 px-5 text-sm font-bold text-white hover:bg-green-900 sm:col-span-2 sm:justify-self-end">
                Créer en brouillon
              </button>
            </form>
          </section>
        )}

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-bold">Évaluations visibles</h2></div>
          {assessments.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="font-semibold">Aucune évaluation visible</p>
              <p className="mt-2 text-sm text-slate-500">Aucun contenu pédagogique autorisé n’est disponible pour votre périmètre.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {assessments.map((assessment) => (
                <article key={assessment.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="font-bold">{assessment.title}</p>
                    <p className="mt-1 text-xs text-slate-500">Édition {assessment.edition_id.slice(0, 8)} · Groupe {assessment.group_id.slice(0, 8)}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{statusLabels[assessment.status] ?? assessment.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

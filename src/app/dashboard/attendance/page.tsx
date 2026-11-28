import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const sessionStatusLabels: Record<string, string> = {
  planifiee: "Planifiée",
  ouverte: "Ouverte",
  cloturee: "Clôturée",
  archivee: "Archivée",
};

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  let sessions: Array<{ id: string; title: string; status: string; edition_id: string; group_id: string | null; starts_at: string | null }> = [];
  let editions: Array<{ id: string; name: string; reference: string }> = [];
  let groups: Array<{ id: string; name: string; edition_id: string }> = [];
  let students: Array<{ id: string; registration_number: string; first_name: string; last_name: string }> = [];
  let canManage = false;

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) redirect("/login");

    const { data: profile } = await supabase
      .schema("identity")
      .from("profiles")
      .select("id, organization_id")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();

    if (profile) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: roles } = await supabase
        .schema("identity")
        .from("user_roles")
        .select("scope_type, scope_id")
        .eq("profile_id", profile.id)
        .in("role_code", ["PRES", "SG", "TG", "VP", "ORG", "BUR"])
        .is("deleted_at", null)
        .lte("valid_from", today)
        .or(`valid_until.is.null,valid_until.gte.${today}`);

      const editionIds = [...new Set((roles ?? []).filter((role) => role.scope_type === "edition").map((role) => role.scope_id))];
      const accessibleEditionIds = editionIds;
      canManage = editionIds.length > 0;

      if (editionIds.length) {
        const { data: editionRows } = await supabase
          .schema("projects")
          .from("editions")
          .select("id, name, reference")
          .in("id", editionIds)
          .is("deleted_at", null);
        editions = editionRows ?? [];

        const { data: groupRows } = await supabase
          .schema("projects")
          .from("groups")
          .select("id, name, edition_id")
          .in("edition_id", editionIds)
          .is("deleted_at", null);
        groups = groupRows ?? [];

        const { data: studentRows } = await supabase
          .schema("students")
          .from("students")
          .select("id, registration_number, first_name, last_name")
          .eq("organization_id", profile.organization_id)
          .is("deleted_at", null)
          .order("last_name", { ascending: true });
        students = studentRows ?? [];
      }

      if (accessibleEditionIds.length) {
        const { data: sessionRows } = await supabase
          .schema("attendance")
          .from("sessions")
          .select("id, title, status, edition_id, group_id, starts_at")
          .in("edition_id", accessibleEditionIds)
          .is("deleted_at", null)
          .order("created_at", { ascending: false });
        sessions = sessionRows ?? [];
      }
    }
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
          <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-700">Pointage institutionnel</p>
          <h1 className="mt-2 text-3xl font-bold">Présences</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Les séances et pointages restent limités aux rôles du bureau dans l’édition exacte.</p>
        </section>

        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error === "invalid"
              ? "Veuillez saisir des informations valides pour cette séance ou ce pointage."
              : error === "forbidden"
                ? "Votre rôle ou votre périmètre ne permet pas cette opération."
                : error === "duplicate"
                  ? "Un pointage existe déjà pour cet élève dans cette séance."
                  : "L’opération sur les présences n’a pas pu être enregistrée."}
          </p>
        )}

        {canManage && editions.length > 0 && (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-700">Bureau habilité</p>
            <h2 className="mt-2 text-xl font-bold">Créer une séance</h2>
            <form action="/dashboard/attendance/create" method="post" className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="mb-2 block text-sm font-semibold">Titre de la séance</span>
                <input name="title" required maxLength={160} placeholder="Pointage du matin" className="h-11 w-full rounded-xl border border-slate-300 px-3 outline-none focus:border-violet-700 focus:ring-4 focus:ring-violet-700/10" />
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
                <select name="groupId" defaultValue="" className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3">
                  <option value="">Tous les participants</option>
                  {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                </select>
              </label>
              <button type="submit" className="h-11 rounded-xl bg-violet-800 px-5 text-sm font-bold text-white hover:bg-violet-900 sm:col-span-2 sm:justify-self-end">
                Planifier la séance
              </button>
            </form>
          </section>
        )}

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-bold">Séances</h2></div>
          {sessions.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="font-semibold">Aucune séance visible</p>
              <p className="mt-2 text-sm text-slate-500">Aucune séance n’est accessible dans vos périmètres actifs.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sessions.map((session) => (
                <article key={session.id} className="px-5 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold">{session.title}</p>
                      <p className="mt-1 text-xs text-slate-500">Édition {session.edition_id.slice(0, 8)} · {session.group_id ? `Groupe ${session.group_id.slice(0, 8)}` : "Périmètre global"}</p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{sessionStatusLabels[session.status] ?? session.status}</span>
                  </div>

                  {session.status === "planifiee" && (
                    <form action="/dashboard/attendance/status" method="post" className="mt-4">
                      <input type="hidden" name="sessionId" value={session.id} />
                      <input type="hidden" name="status" value="ouverte" />
                      <button type="submit" className="h-9 rounded-lg bg-violet-800 px-4 text-xs font-bold text-white">Ouvrir le pointage</button>
                    </form>
                  )}

                  {session.status === "ouverte" && (
                    <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_180px_auto]">
                      {students.length > 0 && (
                        <>
                          <form action="/dashboard/attendance/records/create" method="post" className="contents">
                            <input type="hidden" name="sessionId" value={session.id} />
                            <select name="participantId" required defaultValue="" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">
                              <option value="" disabled>Choisir un élève</option>
                              {students.map((student) => <option key={student.id} value={student.id}>{student.last_name}, {student.first_name}</option>)}
                            </select>
                            <select name="attendanceStatus" defaultValue="present" className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm">
                              <option value="present">Présent</option>
                              <option value="absent">Absent</option>
                              <option value="retard">Retard</option>
                              <option value="absence_justifiee">Absence justifiée</option>
                              <option value="absence_injustifiee">Absence injustifiée</option>
                              <option value="excuse">Excusé</option>
                            </select>
                            <button type="submit" className="h-10 rounded-lg border border-violet-200 px-4 text-sm font-bold text-violet-800">Enregistrer</button>
                          </form>
                        </>
                      )}
                      <form action="/dashboard/attendance/status" method="post" className="sm:col-span-3">
                        <input type="hidden" name="sessionId" value={session.id} />
                        <input type="hidden" name="status" value="cloturee" />
                        <button type="submit" className="h-9 rounded-lg border border-slate-300 px-4 text-xs font-bold text-slate-700">Clôturer la séance</button>
                      </form>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

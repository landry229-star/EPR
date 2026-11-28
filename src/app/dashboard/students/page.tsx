import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const errorMessages: Record<string, string> = {
  invalid: "Choisissez un élève et une édition valides.",
  forbidden: "Votre rôle ne permet pas de créer une inscription pour cette édition.",
  duplicate: "Cet élève possède déjà un dossier dans cette édition.",
  server: "L’inscription n’a pas pu être enregistrée. Réessayez.",
};

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error: actionError } = await searchParams;
  let students: Array<{ id: string; registration_number: string; first_name: string; last_name: string }> = [];
  let registrations: Array<{ id: string; status: string; edition_id: string; student_id: string }> = [];
  let canCreateRegistration = false;
  let loadError = false;

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) loadError = true;
    if (!userData.user) redirect("/login");

    const { data: profile, error: profileError } = await supabase
      .schema("identity")
      .from("profiles")
      .select("id")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();

    if (profileError) loadError = true;
    if (profile) {
      const today = new Date().toISOString().slice(0, 10);
      const { data: organizerRoles, error: roleError } = await supabase
        .schema("identity")
        .from("user_roles")
        .select("id")
        .eq("profile_id", profile.id)
        .eq("role_code", "ORG")
        .eq("scope_type", "edition")
        .is("deleted_at", null)
        .lte("valid_from", today)
        .or(`valid_until.is.null,valid_until.gte.${today}`)
        .limit(1);

      if (roleError) loadError = true;
      canCreateRegistration = Boolean(organizerRoles?.length);
    }

    const { data: studentRows, error: studentError } = await supabase
      .schema("students")
      .from("students")
      .select("id, registration_number, first_name, last_name")
      .is("deleted_at", null)
      .order("last_name", { ascending: true });

    if (studentError) loadError = true;
    else students = studentRows ?? [];

    const { data: registrationRows, error: registrationError } = await supabase
      .schema("students")
      .from("registrations")
      .select("id, status, edition_id, student_id")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (registrationError) loadError = true;
    else registrations = registrationRows ?? [];
  } catch {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="text-sm font-bold text-green-800">← Tableau de bord</Link>
          {canCreateRegistration && (
            <Link href="/dashboard/students/new" className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white hover:bg-green-900">
              Nouvelle inscription
            </Link>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-amber-700">Dossiers vérifiés</p>
          <h1 className="mt-2 text-3xl font-bold">Élèves & inscriptions</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Les dossiers affichés respectent RLS et les rattachements responsables vérifiés.</p>
        </section>

        {actionError && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {errorMessages[actionError] ?? errorMessages.server}
          </p>
        )}
        {loadError && (
          <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Certaines données ou permissions n’ont pas pu être chargées. Rechargez la page ou contactez l’administrateur.
          </p>
        )}

        <section className="mt-8 grid gap-4 lg:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Élèves visibles</p>
            <p className="mt-3 text-3xl font-bold">{students.length}</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Inscriptions visibles</p>
            <p className="mt-3 text-3xl font-bold">{registrations.length}</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-500">Inscriptions actives</p>
            <p className="mt-3 text-3xl font-bold">{registrations.filter((registration) => registration.status === "inscrit").length}</p>
          </article>
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-bold">Dossiers visibles</h2>
          </div>
          {students.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="font-semibold text-slate-800">{loadError ? "Les dossiers n’ont pas pu être chargés" : "Aucun dossier visible"}</p>
              <p className="mt-2 text-sm text-slate-500">{loadError ? "Réessayez plus tard ou contactez l’administrateur." : "Le compte ne dispose peut-être pas d’un rôle ou d’un rattachement vérifié autorisant l’accès."}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {students.map((student) => (
                <article key={student.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="font-bold text-slate-900">{student.first_name} {student.last_name}</p>
                    <p className="mt-1 text-xs text-slate-500">N° {student.registration_number}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">Accès autorisé</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

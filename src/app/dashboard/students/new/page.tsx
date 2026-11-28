import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const errorMessages: Record<string, string> = {
  invalid: "Choisissez un élève et une édition valides.",
  forbidden: "Votre rôle ne permet pas de créer une inscription pour cette édition.",
  duplicate: "Cet élève possède déjà un dossier dans cette édition.",
  server: "L’inscription n’a pas pu être enregistrée. Réessayez.",
};

export default async function NewStudentRegistrationPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, supabase] = await Promise.all([
    searchParams,
    createSupabaseServerClient(),
  ]);
  const { data: userData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    return (
      <RegistrationPageShell>
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Votre session n’a pas pu être vérifiée. Rechargez la page.
        </p>
      </RegistrationPageShell>
    );
  }
  if (!userData.user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .schema("identity")
    .from("profiles")
    .select("id, organization_id")
    .eq("auth_user_id", userData.user.id)
    .maybeSingle();

  if (profileError) {
    return (
      <RegistrationPageShell>
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Votre profil n’a pas pu être chargé.
        </p>
      </RegistrationPageShell>
    );
  }
  if (!profile) {
    return (
      <RegistrationPageShell>
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Aucun profil institutionnel n’est associé à ce compte.
        </p>
      </RegistrationPageShell>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const { data: roles, error: rolesError } = await supabase
    .schema("identity")
    .from("user_roles")
    .select("scope_id")
    .eq("profile_id", profile.id)
    .eq("role_code", "ORG")
    .eq("scope_type", "edition")
    .is("deleted_at", null)
    .lte("valid_from", today)
    .or(`valid_until.is.null,valid_until.gte.${today}`);

  if (rolesError) {
    return (
      <RegistrationPageShell>
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Les périmètres autorisés n’ont pas pu être chargés.
        </p>
      </RegistrationPageShell>
    );
  }

  const editionIds = [...new Set((roles ?? []).map((role) => role.scope_id))];
  const [editionsResult, candidateResults] = await Promise.all([
    editionIds.length
      ? supabase
          .schema("projects")
          .from("editions")
          .select("id, reference, name")
          .in("id", editionIds)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    Promise.all(
      editionIds.map((editionId) =>
        supabase
          .schema("identity")
          .rpc("list_registration_candidates", { target_edition_id: editionId }),
      ),
    ),
  ]);

  type RegistrationCandidate = {
    id: string;
    registration_number: string;
    first_name: string;
    last_name: string;
  };

  const loadError = Boolean(
    editionsResult.error || candidateResults.some((result) => result.error),
  );
  const editions = editionsResult.data ?? [];
  const students: RegistrationCandidate[] = [
    ...new Map(
      candidateResults.flatMap((result) =>
        ((result.data ?? []) as RegistrationCandidate[]).map(
          (student) => [student.id, student] as const,
        ),
      ),
    ).values(),
  ].sort((left: RegistrationCandidate, right: RegistrationCandidate) =>
    `${left.last_name} ${left.first_name}`.localeCompare(`${right.last_name} ${right.first_name}`),
  );

  return (
    <RegistrationPageShell>
      <section>
        <p className="text-xs font-bold uppercase tracking-[.16em] text-amber-700">Dossier élève existant</p>
        <h1 className="mt-2 text-3xl font-bold">Nouvelle inscription</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Cette étape crée uniquement un brouillon pour un élève existant et une édition sur laquelle vous êtes Organisateur.
          Elle ne confirme ni les pièces ni l’admission.
        </p>
      </section>

      {error && errorMessages[error] && (
        <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMessages[error]}
        </p>
      )}

      {loadError && (
        <p role="alert" className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Les élèves ou éditions n’ont pas pu être chargés. Réessayez plus tard.
        </p>
      )}

      {loadError ? (
        <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Le formulaire reste désactivé tant que les données et permissions n’ont pas pu être vérifiées.
        </section>
      ) : students.length === 0 || editions.length === 0 ? (
        <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          {students.length === 0
            ? "Aucun dossier élève existant n’est visible dans votre organisation. La création de nouveaux dossiers sera ajoutée avec les vérifications d’identité et de pièces requises."
            : "Aucune édition relevant de votre rôle actif d’Organisateur n’est disponible."}
        </section>
      ) : (
        <form action="/dashboard/students/create" method="post" className="mt-7 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Élève</span>
            <select name="studentId" required defaultValue="" className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10">
              <option value="" disabled>Choisir un élève</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.last_name}, {student.first_name} — {student.registration_number}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Édition</span>
            <select name="editionId" required defaultValue="" className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10">
              <option value="" disabled>Choisir une édition</option>
              {editions.map((edition) => (
                <option key={edition.id} value={edition.id}>{edition.name} — {edition.reference}</option>
              ))}
            </select>
          </label>

          <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
            Le dossier sera créé en brouillon. Un doublon, des pièces manquantes ou un groupe incompatible empêchent sa validation.
          </p>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <Link href="/dashboard/students" className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 px-5 text-sm font-bold text-slate-700 hover:bg-slate-50">
              Annuler
            </Link>
            <button type="submit" className="h-11 rounded-xl bg-green-800 px-5 text-sm font-bold text-white hover:bg-green-900">
              Créer le brouillon
            </button>
          </div>
        </form>
      )}
    </RegistrationPageShell>
  );
}

function RegistrationPageShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/dashboard/students" className="text-sm font-bold text-green-800">← Élèves & inscriptions</Link>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">{children}</div>
    </main>
  );
}

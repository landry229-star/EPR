import Link from "next/link";

const errorMessages: Record<string, string> = {
  invalid: "Veuillez saisir une référence et un nom valides.",
  profile: "Votre profil d’organisation est introuvable.",
  forbidden: "Seul l’Organisateur général peut créer un projet pour cette organisation.",
  duplicate: "Cette référence existe déjà dans l’organisation.",
  server: "Le projet n’a pas pu être enregistré. Réessayez.",
};

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/dashboard/projects" className="text-sm font-bold text-green-800">← Projets & éditions</Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <section>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Gestion opérationnelle</p>
          <h1 className="mt-2 text-3xl font-bold">Créer un projet</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Un projet est créé en brouillon. Son lancement et celui de ses éditions suivent ensuite le processus de validation prévu.</p>
        </section>

        {error && errorMessages[error] && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {errorMessages[error]}
          </p>
        )}

        <form action="/dashboard/projects/create" method="post" className="mt-7 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Référence du projet</span>
            <input name="reference" required maxLength={64} autoComplete="off" placeholder="TD-2027" className="h-12 w-full rounded-xl border border-slate-300 px-4 uppercase outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
            <span className="mt-2 block text-xs text-slate-500">La référence doit être unique dans l’organisation.</span>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold">Nom du projet</span>
            <input name="name" required maxLength={160} autoComplete="off" placeholder="Travaux dirigés 2027" className="h-12 w-full rounded-xl border border-slate-300 px-4 outline-none focus:border-green-700 focus:ring-4 focus:ring-green-700/10" />
          </label>

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <Link href="/dashboard/projects" className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 px-5 text-sm font-bold text-slate-700 hover:bg-slate-50">
              Annuler
            </Link>
            <button type="submit" className="h-11 rounded-xl bg-green-800 px-5 text-sm font-bold text-white hover:bg-green-900">
              Créer le projet
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

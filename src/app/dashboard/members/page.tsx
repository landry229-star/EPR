import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const statusLabels: Record<string, string> = {
  soumise: "À examiner",
  en_verification: "En vérification",
  approuvee: "Approuvée",
  rejetee: "Rejetée",
  annulee: "Annulée",
};

export default async function MembershipRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string; warning?: string; error?: string }>;
}) {
  const params = await searchParams;
  let requests: Array<{
    id: string;
    full_name: string;
    email: string;
    phone: string;
    profession: string | null;
    motivation: string;
    status: string;
    identity_verified: boolean;
    activation_email_sent: boolean;
    activated_at: string | null;
    reviewer_motive: string | null;
    created_at: string;
  }> = [];

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) redirect("/login");

    const { data, error } = await supabase
      .schema("identity")
      .from("membership_requests")
      .select("id, full_name, email, phone, profession, motivation, status, identity_verified, activation_email_sent, activated_at, reviewer_motive, created_at")
      .order("created_at", { ascending: false });

    if (!error) requests = data ?? [];
  } catch {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/dashboard" className="text-sm font-bold text-green-800">← Tableau de bord</Link>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
            {requests.filter((request) => request.status === "soumise" || request.status === "en_verification").length} demande(s) à traiter
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <section>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-green-800">Adhésion</p>
          <h1 className="mt-2 text-3xl font-bold">Demandes d’inscription</h1>
          <p className="mt-2 text-sm text-slate-600">Seul l’Organisateur général valide l’identité. Le rôle membre est activé après confirmation de l’adresse électronique.</p>
        </section>

        {params.updated && !params.warning && (
          <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            Demande mise à jour. La personne reçoit un lien pour confirmer son adresse et activer son compte.
          </p>
        )}
        {params.warning === "activation-email" && (
          <p role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            La demande est approuvée, mais le lien n’a pas pu être envoyé ou enregistré. La personne peut le redemander depuis la page d’activation.
          </p>
        )}
        {params.error && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {params.error === "motive"
              ? "Un motif est obligatoire pour rejeter une demande."
              : params.error === "forbidden"
                ? "Vous n’êtes pas autorisé à effectuer cette action ou la demande a changé."
                : params.error === "profile"
                  ? "Votre profil institutionnel est introuvable."
                  : params.error === "invalid"
                    ? "Cette transition n’est pas autorisée pour le statut actuel."
                    : "L’action n’a pas pu être réalisée. Réessayez ou contactez l’administrateur."}
          </p>
        )}

        {requests.length === 0 ? (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <p className="font-bold">Aucune demande visible</p>
            <p className="mt-2 text-sm text-slate-500">Les demandes peuvent être absentes ou votre rôle périmétré ne les autorise pas.</p>
          </section>
        ) : (
          <section className="mt-8 space-y-4">
            {requests.map((request) => (
              <article key={request.id} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-lg font-bold">{request.full_name}</p>
                    <p className="mt-1 text-sm text-slate-600">{request.email} · {request.phone}</p>
                    {request.profession && <p className="mt-1 text-sm text-slate-500">{request.profession}</p>}
                  </div>
                  <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                    {statusLabels[request.status] ?? request.status}
                  </span>
                </div>

                <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">{request.motivation}</p>

                {request.status === "approuvee" && (
                  <p className="mt-4 text-sm text-slate-600">
                    {request.activated_at
                      ? "Compte Supabase activé — rôle MEM attribué."
                      : request.activation_email_sent
                        ? "En attente de confirmation du lien d’activation envoyé."
                        : "En attente d’activation. La personne peut demander un nouveau lien sur /inscription/activer."}
                  </p>
                )}

                {(request.status === "soumise" || request.status === "en_verification") && (
                  <div className="mt-5 flex flex-wrap gap-3">
                    {request.status === "soumise" && (
                      <form action="/dashboard/members/actions" method="post">
                        <input type="hidden" name="id" value={request.id} />
                        <input type="hidden" name="status" value="en_verification" />
                        <button type="submit" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
                          Commencer la vérification
                        </button>
                      </form>
                    )}

                    {request.status === "en_verification" && (
                      <>
                        <form action="/dashboard/members/actions" method="post">
                          <input type="hidden" name="id" value={request.id} />
                          <input type="hidden" name="status" value="approuvee" />
                          <button type="submit" className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white hover:bg-green-900">
                            Vérifier — approuver et envoyer le lien
                          </button>
                        </form>
                        <form action="/dashboard/members/actions" method="post" className="flex items-center gap-2">
                          <input type="hidden" name="id" value={request.id} />
                          <input type="hidden" name="status" value="rejetee" />
                          <input name="motive" required placeholder="Motif du rejet" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
                          <button type="submit" className="h-10 rounded-lg border border-red-200 px-4 text-sm font-bold text-red-700 hover:bg-red-50">
                            Rejeter
                          </button>
                        </form>
                      </>
                    )}
                  </div>
                )}

                {request.status === "rejetee" && request.reviewer_motive && (
                  <p className="mt-4 text-sm text-red-700">Motif : {request.reviewer_motive}</p>
                )}
              </article>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}

import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { InspectionForm } from "../vice-presidency/inspection-form";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ findingId?: string }>;

export default async function InspectionResponsePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { findingId } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: finding, error } = await supabase.schema("finance")
    .from("inspection_findings")
    .select("id, edition_id, transaction_id, status, description")
    .eq("id", findingId ?? "")
    .maybeSingle();

  if (error || !finding) {
    return (
      <ResponseState
        title={error ? "Demande indisponible" : "Accès refusé"}
        message={error ? "La demande n’a pas pu être vérifiée. Réessayez plus tard." : "Cette demande n’est pas attribuée à votre compte."}
      />
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10 text-slate-950">
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Réponse à une inspection</p>
        <h1 className="mt-2 text-2xl font-bold">Demande d’explication</h1>
        {finding.status !== "explanation_requested" ? (
          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <p className="font-semibold">Cette demande n’attend plus de réponse.</p>
            <p className="mt-2 text-sm text-slate-600">État actuel : {finding.status}.</p>
          </div>
        ) : (
          <>
            <p className="mt-5 text-sm leading-6 text-slate-600">Le constat soumis par la Vice-présidence :</p>
            <blockquote className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6">{finding.description}</blockquote>
            <div className="mt-6">
              <InspectionForm
                editionId={finding.edition_id}
                transactionId={finding.transaction_id}
                findingId={finding.id}
                action="respond"
                label="Votre réponse"
              />
            </div>
          </>
        )}
        <Link href="/dashboard" className="mt-6 inline-flex text-sm font-bold text-green-800 hover:underline">
          Revenir au tableau de bord →
        </Link>
      </section>
    </main>
  );
}

function ResponseState({ title, message }: { title: string; message: string }) {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10 text-slate-950">
      <section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <h1 className="text-xl font-bold text-amber-950">{title}</h1>
        <p className="mt-2 text-sm text-amber-900">{message}</p>
        <Link href="/dashboard" className="mt-5 inline-flex font-bold text-green-800 hover:underline">Revenir au tableau de bord →</Link>
      </section>
    </main>
  );
}

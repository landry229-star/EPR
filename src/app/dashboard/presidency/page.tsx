import Link from "next/link";
import type { ReactNode } from "react";
import { getAvailableSpaces } from "@/lib/spaces";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getPresidencyMetrics,
  type PresidencyArbitrationCase,
  type PresidencyEdition,
  type PresidencyFinancialTransaction,
  type PresidencyMeeting,
  type PresidencyMinutes,
  type PresidencyOverview,
  type PresidencyProject,
} from "@/modules/spaces/domain/presidency-overview";
import { formatXofMinorAmount } from "@/modules/spaces/domain/financial-inspection";
import { PresidencyNavigation } from "./navigation";

export const dynamic = "force-dynamic";

const projectStatusLabels: Record<string, string> = {
  brouillon: "Brouillon",
  preparation: "En préparation",
  active: "Actif",
  suspendu: "Suspendu",
  termine: "Terminé",
  cloture_attente: "Clôture à examiner",
  cloture: "Clôturé",
  archive: "Archivé",
};

const editionStatusLabels: Record<string, string> = {
  brouillon: "Brouillon",
  preparation: "En préparation",
  active: "Active",
  suspendue: "Suspendue",
  terminee_attente_cloture: "Clôture à examiner",
  cloturee: "Clôturée",
  archivee: "Archivée",
};

const meetingStatusLabels: Record<string, string> = {
  preparee: "Préparée",
  convoquee: "Convoquée",
  tenue: "Tenue",
  cloturee: "Clôturée",
  archivee: "Archivée",
};

const minutesStatusLabels: Record<string, string> = {
  brouillon: "Brouillon",
  soumis: "Soumis",
  valide: "Validé",
  archive: "Archivé",
};

const emptyOverview: PresidencyOverview = {
  projects: [],
  editions: [],
  meetings: [],
  minutes: [],
  arbitrationCases: [],
  financialTransactions: [],
  error: null,
};

async function loadPresidencyOverview(organizationId: string): Promise<PresidencyOverview> {
  const supabase = await createSupabaseServerClient();

  const { data: projectRows, error: projectsError } = await supabase
    .schema("projects")
    .from("projects")
    .select("id, name, reference, status")
    .eq("organization_id", organizationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (projectsError) return { ...emptyOverview, error: "projects" };
  const projects = (projectRows ?? []) as PresidencyProject[];
  const projectIds = projects.map((project) => project.id);

  let editions: PresidencyEdition[] = [];
  if (projectIds.length) {
    const { data: editionRows, error: editionsError } = await supabase
      .schema("projects")
      .from("editions")
      .select("id, name, reference, status")
      .in("project_id", projectIds)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (editionsError) return { ...emptyOverview, projects, error: "editions" };
    editions = (editionRows ?? []) as PresidencyEdition[];
  }

  const { data: meetingRows, error: meetingsError } = await supabase
    .schema("governance")
    .from("meetings")
    .select("id, title, status, held_at, created_at")
    .eq("organization_id", organizationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(10);

  if (meetingsError) return { ...emptyOverview, projects, editions, error: "meetings" };
  const meetings = (meetingRows ?? []) as PresidencyMeeting[];
  const meetingIds = meetings.map((meeting) => meeting.id);

  let minutes: PresidencyMinutes[] = [];
  if (meetingIds.length) {
    const { data: minutesRows, error: minutesError } = await supabase
      .schema("governance")
      .from("minutes")
      .select("meeting_id, status")
      .in("meeting_id", meetingIds)
      .is("deleted_at", null);

    if (minutesError) return { ...emptyOverview, projects, editions, meetings, error: "minutes" };
    minutes = (minutesRows ?? []) as PresidencyMinutes[];
  }

  return {
    projects,
    editions,
    meetings,
    minutes,
    arbitrationCases: [],
    financialTransactions: [],
    error: null,
  };
}

async function loadPresidencyOperationalData(
  organizationId: string,
  editions: readonly PresidencyEdition[],
): Promise<{
  arbitrationCases: PresidencyArbitrationCase[];
  financialTransactions: PresidencyFinancialTransaction[];
  error: string | null;
}> {
  const supabase = await createSupabaseServerClient();
  const [casesResult, transactionsResult] = await Promise.all([
    supabase.schema("governance").from("arbitration_cases")
      .select("id, case_reference, title, status, urgency, created_at")
      .eq("organization_id", organizationId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(100),
    editions.length
      ? supabase.schema("finance").from("financial_transactions")
          .select("amount_minor, currency, transaction_type, status")
          .in("edition_id", editions.map((edition) => edition.id))
          .order("created_at", { ascending: false })
          .limit(1000)
      : Promise.resolve({ data: [], error: null }),
  ]);
  return {
    arbitrationCases: (casesResult.data ?? []) as PresidencyArbitrationCase[],
    financialTransactions: (transactionsResult.data ?? []) as PresidencyFinancialTransaction[],
    error: casesResult.error || transactionsResult.error ? "operations" : null,
  };
}

export default async function PresidencyPage({
  searchParams,
}: {
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ organizationId }, access] = await Promise.all([
    searchParams,
    getAvailableSpaces(),
  ]);
  const selectedSpace = access.spaces.find(
    (space) =>
      space.roleCode === "PRES" &&
      space.scopeType === "organization" &&
      space.scopeId === organizationId,
  );

  if (access.error || !selectedSpace) {
    return (
      <AccessState error={Boolean(access.error)} />
    );
  }

  const baseOverview = await loadPresidencyOverview(selectedSpace.scopeId);
  const operationalData = await loadPresidencyOperationalData(selectedSpace.scopeId, baseOverview.editions);
  const overview: PresidencyOverview = {
    ...baseOverview,
    ...operationalData,
    error: baseOverview.error ?? operationalData.error,
  };
  const metrics = getPresidencyMetrics(overview);
  const casesError = overview.error === "operations";
  const pageError = Boolean(overview.error);
  const minutesByMeeting = new Map(overview.minutes.map((minutes) => [minutes.meeting_id, minutes]));

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href={`/dashboard/space?role=PRES&scope=organization&id=${encodeURIComponent(selectedSpace.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">
            ← Espace Présidence
          </Link>
          <form action="/auth/signout" method="post">
            <button type="submit" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Déconnexion
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <PresidencyNavigation organizationId={selectedSpace.scopeId} activePath="/dashboard/presidency" />
        <section className="overflow-hidden rounded-3xl bg-[#073b2a] px-6 py-8 text-white sm:px-8">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-yellow-300">Pilotage institutionnel</p>
          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Tableau de bord de la Présidence</h1>
          <p className="mt-2 text-sm leading-6 text-emerald-50/80">
            Vue d’ensemble de {selectedSpace.scopeLabel}. Les données affichées suivent les autorisations de lecture de votre compte.
          </p>
        </section>

        {pageError && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Certaines données institutionnelles ou financières n’ont pas pu être chargées. Les indicateurs partiels sont signalés comme indisponibles.
          </p>
        )}

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard label="Projets suivis" value={overview.error ? "—" : metrics.projectCount} detail={overview.error ? "Indicateur indisponible" : `${metrics.activeProjectCount} actif(s)`} />
          <MetricCard label="Éditions" value={overview.error ? "—" : metrics.editionCount} detail={overview.error ? "Indicateur indisponible" : `${metrics.activeEditionCount} active(s)`} />
          <MetricCard label="Réunions visibles" value={overview.error ? "—" : metrics.meetingCount} detail={overview.error ? "Indicateur indisponible" : "10 plus récentes au maximum"} />
          <MetricCard label="Procès-verbaux à suivre" value={overview.error ? "—" : metrics.minutesToReviewCount} detail={overview.error ? "Indicateur indisponible" : "Brouillon ou soumis"} />
          <MetricCard label="Dossiers ouverts" value={casesError ? "—" : metrics.openCaseCount} detail={casesError ? "Indicateur indisponible" : `${metrics.urgentCaseCount} urgent(s) · 100 plus récents`} />
          <MetricCard label="Recettes visibles" value={overview.error ? "—" : formatXofMinorAmount(metrics.visibleReceiptsMinor)} detail={overview.error ? "Indicateur indisponible" : "Transactions XOF · 1 000 au maximum"} />
        </section>

        <section className="mt-8 grid gap-6 xl:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Activité opérationnelle</p>
                <h2 className="mt-1 font-bold">Projets récents</h2>
              </div>
              <Link href={`/dashboard/presidency/projects?organizationId=${encodeURIComponent(selectedSpace.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">Voir les projets</Link>
            </div>
            {overview.projects.length ? (
              <ul className="divide-y divide-slate-100">
                {overview.projects.slice(0, 6).map((project) => (
                  <li key={project.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-semibold">{project.name}</p>
                      <p className="mt-1 text-xs text-slate-500">Référence {project.reference}</p>
                    </div>
                    <StatusBadge>{projectStatusLabels[project.status] ?? project.status}</StatusBadge>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState error={Boolean(overview.error)} item="projet" />
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Gouvernance</p>
                <h2 className="mt-1 font-bold">Réunions et procès-verbaux</h2>
              </div>
              <Link href={`/dashboard/presidency/governance?organizationId=${encodeURIComponent(selectedSpace.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">Registre</Link>
            </div>
            {overview.meetings.length ? (
              <ul className="divide-y divide-slate-100">
                {overview.meetings.map((meeting) => {
                  const minutes = minutesByMeeting.get(meeting.id);
                  return (
                    <li key={meeting.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{meeting.title}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {meeting.held_at
                              ? new Date(meeting.held_at).toLocaleString("fr-FR")
                              : `Créée le ${new Date(meeting.created_at).toLocaleDateString("fr-FR")}`}
                          </p>
                        </div>
                        <StatusBadge>{meetingStatusLabels[meeting.status] ?? meeting.status}</StatusBadge>
                      </div>
                      <p className="mt-3 text-xs text-slate-600">
                        Procès-verbal : {minutes ? minutesStatusLabels[minutes.status] ?? minutes.status : "Non disponible"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState error={Boolean(overview.error)} item="réunion" />
            )}
          </div>
        </section>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Arbitrage</p>
              <h2 className="mt-1 font-bold">Dossiers récents</h2>
            </div>
            <Link href={`/dashboard/presidency/cases?organizationId=${encodeURIComponent(selectedSpace.scopeId)}`} className="text-sm font-bold text-green-800 hover:underline">Ouvrir le registre</Link>
          </div>
          {casesError ? <EmptyState error item="dossier" /> : overview.arbitrationCases.length ? (
            <ul className="divide-y divide-slate-100">
              {overview.arbitrationCases.slice(0, 5).map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div><p className="font-semibold">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.case_reference} · {new Date(item.created_at).toLocaleDateString("fr-FR")}</p></div>
                  <StatusBadge>{item.status.replaceAll("_", " ")}{item.urgency === "urgent" ? " · urgent" : ""}</StatusBadge>
                </li>
              ))}
            </ul>
          ) : <EmptyState error={false} item="dossier" />}
        </section>

        <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="text-sm font-bold text-amber-950">Périmètre des informations</h2>
          <p className="mt-2 text-sm leading-6 text-amber-900/80">
            Les rapports détaillés et décisions sont accessibles depuis les onglets ci-dessus, sous réserve des politiques RLS et des limites de lignes indiquées. Les budgets ne sont pas estimés lorsqu’aucun budget n’est enregistré.
          </p>
        </section>
      </div>
    </main>
  );
}

function AccessState({ error }: { error: boolean }) {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-12 text-slate-950">
      <section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <h1 className="text-xl font-bold text-amber-950">
          {error ? "Vérification des accès indisponible" : "Accès réservé à la Présidence"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-amber-900">
          {error
            ? "Les rôles actifs n’ont pas pu être vérifiés. Réessayez plus tard."
            : "Ce périmètre n’est pas attribué à votre compte ou votre mandat n’est plus actif."}
        </p>
        <Link href="/dashboard" className="mt-5 inline-flex rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white hover:bg-green-900">
          Revenir à la sélection des espaces
        </Link>
      </section>
    </main>
  );
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number | string;
  detail: string;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm font-semibold text-slate-600">{label}</p>
      <p className="mt-3 text-3xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </article>
  );
}

function StatusBadge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
      {children}
    </span>
  );
}

function EmptyState({ error, item }: { error: boolean; item: string }) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="font-semibold">{error ? `Les données (${item}) n’ont pas pu être chargées` : `Aucun ${item} visible`}</p>
      <p className="mt-2 text-sm text-slate-500">
        {error ? "Réessayez plus tard ou contactez l’administrateur." : "Aucune donnée n’est disponible dans ce périmètre."}
      </p>
    </div>
  );
}

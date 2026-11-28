export interface PresidencyProject {
  id: string;
  name: string;
  reference: string;
  status: string;
}

export interface PresidencyEdition {
  id: string;
  name: string;
  reference: string;
  status: string;
}

export interface PresidencyMeeting {
  id: string;
  title: string;
  status: string;
  held_at: string | null;
  created_at: string;
}

export interface PresidencyMinutes {
  meeting_id: string;
  status: string;
}

export interface PresidencyArbitrationCase {
  id: string;
  case_reference: string;
  title: string;
  status: string;
  urgency: string;
  created_at: string;
}

export interface PresidencyFinancialTransaction {
  amount_minor: number | string;
  currency: string;
  transaction_type: string;
  status: string;
}

export interface PresidencyOverview {
  projects: PresidencyProject[];
  editions: PresidencyEdition[];
  meetings: PresidencyMeeting[];
  minutes: PresidencyMinutes[];
  arbitrationCases: PresidencyArbitrationCase[];
  financialTransactions: PresidencyFinancialTransaction[];
  error: string | null;
}

export interface PresidencyMetrics {
  projectCount: number;
  activeProjectCount: number;
  editionCount: number;
  activeEditionCount: number;
  meetingCount: number;
  minutesToReviewCount: number;
  openCaseCount: number;
  urgentCaseCount: number;
  visibleReceiptsMinor: bigint;
}

export function getPresidencyMetrics(overview: PresidencyOverview): PresidencyMetrics {
  const minutesToReviewCount = overview.minutes.filter(
    (minutes) => minutes.status === "brouillon" || minutes.status === "soumis",
  ).length;
  const openCases = overview.arbitrationCases.filter(
    (item) => !["approuve", "rejete", "clos"].includes(item.status),
  );
  const visibleReceiptsMinor = overview.financialTransactions
    .filter((transaction) =>
      transaction.currency === "XOF" &&
      transaction.transaction_type === "payment" &&
      transaction.status !== "annule",
    )
    .reduce((total, transaction) => total + BigInt(transaction.amount_minor), BigInt(0));

  return {
    projectCount: overview.projects.length,
    activeProjectCount: overview.projects.filter((project) => project.status === "active").length,
    editionCount: overview.editions.length,
    activeEditionCount: overview.editions.filter((edition) => edition.status === "active").length,
    meetingCount: overview.meetings.length,
    minutesToReviewCount,
    openCaseCount: openCases.length,
    urgentCaseCount: openCases.filter((item) => item.urgency === "urgent").length,
    visibleReceiptsMinor,
  };
}

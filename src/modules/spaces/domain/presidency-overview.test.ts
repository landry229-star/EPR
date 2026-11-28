import assert from "node:assert/strict";
import test from "node:test";
import {
  getPresidencyMetrics,
  type PresidencyOverview,
} from "./presidency-overview.ts";

test("presidency metrics count only active projects and editions", () => {
  const overview: PresidencyOverview = {
    projects: [
      { id: "p1", name: "Projet actif", reference: "P1", status: "active" },
      { id: "p2", name: "Projet brouillon", reference: "P2", status: "brouillon" },
    ],
    editions: [
      { id: "e1", name: "Édition active", reference: "E1", status: "active" },
      { id: "e2", name: "Édition clôturée", reference: "E2", status: "cloturee" },
    ],
    meetings: [
      { id: "m1", title: "Réunion", status: "convoquee", held_at: null, created_at: "2026-11-28" },
    ],
    minutes: [
      { meeting_id: "m1", status: "brouillon" },
      { meeting_id: "m2", status: "soumis" },
      { meeting_id: "m3", status: "valide" },
    ],
    arbitrationCases: [
      { id: "c1", case_reference: "ARB-1", title: "Dossier urgent", status: "soumis", urgency: "urgent", created_at: "2026-11-28" },
      { id: "c2", case_reference: "ARB-2", title: "Dossier bureau", status: "transmis_bureau", urgency: "normal", created_at: "2026-11-28" },
      { id: "c3", case_reference: "ARB-3", title: "Dossier clos", status: "clos", urgency: "urgent", created_at: "2026-11-28" },
    ],
    financialTransactions: [
      { amount_minor: "15000", currency: "XOF", transaction_type: "payment", status: "provisoire" },
      { amount_minor: "5000", currency: "XOF", transaction_type: "payment", status: "rapproche" },
      { amount_minor: "1000", currency: "XOF", transaction_type: "payment", status: "annule" },
      { amount_minor: "3000", currency: "XOF", transaction_type: "expense", status: "executed" },
    ],
    error: null,
  };

  assert.deepEqual(getPresidencyMetrics(overview), {
    projectCount: 2,
    activeProjectCount: 1,
    editionCount: 2,
    activeEditionCount: 1,
    meetingCount: 1,
    minutesToReviewCount: 2,
    openCaseCount: 2,
    urgentCaseCount: 1,
    visibleReceiptsMinor: BigInt(20000),
  });
});

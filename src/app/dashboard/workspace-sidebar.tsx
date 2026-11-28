"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { AvailableSpace } from "@/lib/spaces";
import { getWorkspaceDashboardHref } from "@/lib/workspace-navigation";
import type { SpaceRoleCode } from "@/modules/spaces/domain/spaces";

type Props = {
  children: React.ReactNode;
  spaces: AvailableSpace[];
  displayName: string;
  userEmail: string;
  accessError: string | null;
};

type MenuItem = { label: string; href: string; icon: IconName; root?: boolean };
type MenuSection = { label: string; items: MenuItem[] };
type IconName =
  | "grid"
  | "users"
  | "folder"
  | "chart"
  | "wallet"
  | "receipt"
  | "calendar"
  | "document"
  | "archive"
  | "check"
  | "inbox"
  | "book"
  | "scale"
  | "school"
  | "coins"
  | "clipboard"
  | "settings"
  | "help"
  | "logout"
  | "chevron";

function SidebarIcon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  const paths: Record<IconName, string> = {
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z",
    users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm2 5a4 4 0 0 1 4 4v2m-2-15a4 4 0 0 1 0 8",
    folder: "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z",
    chart: "M4 19V5m0 14h17M8 15l3-4 3 2 5-7",
    wallet: "M4 6.5A2.5 2.5 0 0 1 6.5 4H20v16H6.5A2.5 2.5 0 0 1 4 17.5zM4 8h16m-4 5h.01",
    receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6m-6 4h6",
    calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
    document: "M7 3h7l5 5v13H7zM14 3v5h5m-9 5h6m-6 4h6",
    archive: "M3 4h18v4H3zM5 8v12h14V8m-9 4h4",
    check: "M5 12l4 4L19 6",
    inbox: "M4 4h16v16H4zM4 13h5l2 3h2l2-3h5",
    book: "M4 4h13a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM7 20V7a3 3 0 0 1 3-3",
    scale: "M12 3v18m-7 0h14M5 7h14M5 7l-3 6h6L5 7Zm14 0-3 6h6l-3-6ZM9 3h6",
    school: "M3 10 12 4l9 6-9 6-9-6Zm3 3.5V18l6 3 6-3v-4.5M21 10v6",
    coins: "M12 8c4.4 0 8-1.6 8-3.5S16.4 1 12 1 4 2.6 4 4.5 7.6 8 12 8Zm-8-3.5V9c0 1.9 3.6 3.5 8 3.5 1.5 0 2.9-.2 4-.6M4 9v4.5C4 15.4 7.6 17 12 17c1.2 0 2.3-.1 3.3-.4M4 13.5V19c0 1.9 3.6 3.5 8 3.5 1.5 0 2.9-.2 4-.6M17 14.5c2.8 0 5-1 5-2.2s-2.2-2.2-5-2.2-5 1-5 2.2 2.2 2.2 5 2.2Zm-5 0v3.3c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2v-5.5",
    clipboard: "M9 4h6l1 2h3v15H5V6h3l1-2Zm0 8 2 2 4-4",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2m9-9h-2M5 12H3m15.36-6.36-1.42 1.42M7.06 16.94l-1.42 1.42m12.72 0-1.42-1.42M7.06 7.06 5.64 5.64",
    help: "M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3m.1 4h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z",
    logout: "M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7",
    chevron: "m9 18 6-6-6-6",
  };

  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function iconForItem(label: string): IconName {
  const normalized = label.toLocaleLowerCase("fr");
  if (normalized.includes("tableau") || normalized.includes("espace")) return "grid";
  if (normalized.includes("arbitrage")) return "scale";
  if (normalized.includes("gouvernance") || normalized.includes("bureau") || normalized.includes("adhésion")) return "users";
  if (normalized.includes("projet") || normalized.includes("édition")) return "folder";
  if (normalized.includes("rapport") || normalized.includes("historique")) return "chart";
  if (normalized.includes("budget")) return "chart";
  if (normalized.includes("avance")) return "wallet";
  if (normalized.includes("paiement") || normalized.includes("reçu")) return "receipt";
  if (normalized.includes("accord") || normalized.includes("clôture") || normalized.includes("vérification")) return "check";
  if (normalized.includes("dépense")) return "coins";
  if (normalized.includes("présence")) return "clipboard";
  if (normalized.includes("pédagogie") || normalized.includes("élève")) return "school";
  if (normalized.includes("réunion")) return "calendar";
  if (normalized.includes("procès-verbal") || normalized.includes("décision")) return "document";
  if (normalized.includes("demande")) return "inbox";
  if (normalized.includes("archive") || normalized.includes("document")) return "archive";
  if (normalized.includes("encaissement") || normalized.includes("reliquat")) return "coins";
  return "document";
}

function initials(displayName: string): string {
  return displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

const roleTitles: Record<SpaceRoleCode, string> = {
  PRES: "PRÉSIDENCE",
  VP: "VICE-PRÉSIDENCE",
  ORG: "ORGANISATION GÉNÉRALE",
  SG: "SECRÉTARIAT GÉNÉRAL",
  TG: "TRÉSORERIE GÉNÉRALE",
  BUR: "MEMBRE DU BUREAU",
  ENC_I: "ENCADREUR INTERNE",
  ENC_E: "ENCADREUR EXTERNE",
  COL: "COLLABORATEUR",
  PAR: "PARENT / RESPONSABLE LÉGAL",
  STU: "ÉLÈVE",
  MEM: "MEMBRE",
  ADMIN_TECH: "ADMINISTRATION TECHNIQUE",
};

function routeScopeType(pathname: string): "organization" | "edition" | null {
  if (pathname === "/dashboard/space") return null;
  if (pathname.startsWith("/dashboard/presidency") || pathname.startsWith("/dashboard/secretariat")) {
    return "organization";
  }
  if (pathname === "/dashboard/projects" || pathname === "/dashboard/members") return "organization";
  if (pathname === "/dashboard/pedagogy") return null;
  if (pathname === "/dashboard/attendance") return null;
  if (
    pathname.startsWith("/dashboard/vice-presidency") ||
    pathname.startsWith("/dashboard/treasury") ||
    pathname === "/dashboard/students" ||
    pathname === "/dashboard/finance"
  ) {
    return "edition";
  }
  return null;
}

function routeRoles(pathname: string): SpaceRoleCode[] {
  if (pathname === "/dashboard/space") return [];
  if (pathname.startsWith("/dashboard/presidency")) return ["PRES"];
  if (pathname.startsWith("/dashboard/secretariat")) return ["SG"];
  if (pathname.startsWith("/dashboard/vice-presidency")) return ["VP"];
  if (
    pathname.startsWith("/dashboard/treasury/expense-documents") ||
    pathname.startsWith("/dashboard/treasury/evidence/")
  ) return ["TG", "PRES", "SG", "VP"];
  if (pathname.startsWith("/dashboard/treasury/expense-approvals")) return ["PRES", "SG"];
  if (pathname.startsWith("/dashboard/treasury/closures")) return ["TG", "SG", "VP", "PRES"];
  if (pathname.startsWith("/dashboard/treasury")) return ["TG"];
  if (pathname === "/dashboard/projects" || pathname === "/dashboard/members") return ["ORG"];
  if (pathname === "/dashboard/students") return ["ORG"];
  if (pathname === "/dashboard/pedagogy") return ["ORG", "ENC_I", "ENC_E"];
  if (pathname === "/dashboard/attendance") return ["PRES", "SG", "TG", "VP", "ORG", "BUR", "ENC_I", "ENC_E"];
  if (pathname === "/dashboard/finance") return ["ORG", "TG", "VP"];
  return [];
}

function activeSpaceForRoute(
  pathname: string,
  search: URLSearchParams,
  spaces: readonly AvailableSpace[],
): AvailableSpace | undefined {
  if (pathname === "/dashboard/space") {
    const roleCode = search.get("role");
    const scopeType = search.get("scope");
    const scopeId = search.get("id");
    return spaces.find((space) =>
      space.roleCode === roleCode && space.scopeType === scopeType && space.scopeId === scopeId,
    );
  }

  const allowedRoles = routeRoles(pathname);
  const scopeType = routeScopeType(pathname);
  const allowedScopeTypes = scopeType
    ? [scopeType]
    : pathname === "/dashboard/pedagogy"
      ? ["group", "edition"] as const
      : pathname === "/dashboard/attendance"
        ? ["edition", "group"] as const
        : [];
  if (!allowedScopeTypes.length || !allowedRoles.length) return undefined;

  const preferredRole = search.get("workspaceRole") as SpaceRoleCode | null;
  const roles = preferredRole && allowedRoles.includes(preferredRole)
    ? [preferredRole, ...allowedRoles.filter((role) => role !== preferredRole)]
    : allowedRoles;
  const requestedScopeId = search.get("organizationId") ?? search.get("editionId") ?? search.get("groupId");

  for (const roleCode of roles) {
    for (const scopeType of allowedScopeTypes) {
      const matches = spaces.filter((space) => space.roleCode === roleCode && space.scopeType === scopeType);
      const match = requestedScopeId
        ? matches.find((space) => space.scopeId === requestedScopeId)
        : matches[0];
      if (match) return match;
    }
  }
  return undefined;
}

function scopedHref(path: string, space: AvailableSpace): string {
  const query = new URLSearchParams();
  if (space.scopeType === "organization") query.set("organizationId", space.scopeId);
  if (space.scopeType === "edition") query.set("editionId", space.scopeId);
  if (space.scopeType === "group") query.set("groupId", space.scopeId);
  query.set("workspaceRole", space.roleCode);

  return `${path}?${query.toString()}`;
}

function menuForSpace(space: AvailableSpace): MenuSection[] {
  const item = (label: string, path: string, root = false): MenuItem => ({
    label,
    href: scopedHref(path, space),
    icon: iconForItem(label),
    root,
  });
  const dashboardItem: MenuItem = {
    label: "Tableau de bord",
    href: getWorkspaceDashboardHref(space),
    icon: "grid",
    root: true,
  };

  switch (space.roleCode) {
    case "PRES": {
      const sections: MenuSection[] = [
        {
          label: "Pilotage",
          items: [
            space.scopeType === "organization"
              ? item("Tableau de bord", "/dashboard/presidency", true)
              : dashboardItem,
          ],
        },
        {
          label: "Gouvernance",
          items: [
            item("Dossiers d’arbitrage", "/dashboard/presidency/cases"),
            item("Gouvernance & bureau", "/dashboard/presidency/governance"),
          ],
        },
        {
          label: "Projets",
          items: [item("Projets & éditions", "/dashboard/presidency/projects")],
        },
        {
          label: "Rapports",
          items: [item("Rapports financiers", "/dashboard/presidency/reports")],
        },
      ];
      if (space.scopeType === "edition") {
        sections.push({
          label: "Finances",
          items: [
            item("Clôtures financières", "/dashboard/treasury/closures"),
            item("Accords sur les dépenses", "/dashboard/treasury/expense-approvals"),
          ],
        });
      }
      return sections;
    }
    case "VP":
      return [
        {
          label: "Inspection",
          items: [
            space.scopeType === "edition"
              ? item("Tableau de bord", "/dashboard/vice-presidency", true)
              : dashboardItem,
          ],
        },
        {
          label: "Suivi financier",
          items: [
            item("Avances & budgets", "/dashboard/vice-presidency/advances"),
            item("Historique des constats", "/dashboard/vice-presidency/history"),
            item("Clôtures financières", "/dashboard/treasury/closures"),
          ],
        },
      ];
    case "SG": {
      const sections: MenuSection[] = [
        {
          label: "Pilotage",
          items: [
            space.scopeType === "organization"
              ? item("Tableau de bord", "/dashboard/secretariat", true)
              : dashboardItem,
          ],
        },
        {
          label: "Gouvernance",
          items: [
            item("Réunions", "/dashboard/secretariat/meetings"),
            item("Procès-verbaux", "/dashboard/secretariat/minutes"),
            item("Décisions", "/dashboard/secretariat/decisions"),
          ],
        },
        {
          label: "Administration",
          items: [
            item("Demandes", "/dashboard/secretariat/requests"),
            item("Documents & archives", "/dashboard/secretariat/archives"),
          ],
        },
      ];
      if (space.scopeType === "edition") {
        sections.push({
          label: "Suivi",
          items: [item("Présences", "/dashboard/attendance")],
        });
        sections.push({
          label: "Finances",
          items: [
            item("Vérification des clôtures", "/dashboard/treasury/closures"),
            item("Accords sur les dépenses", "/dashboard/treasury/expense-approvals"),
          ],
        });
      }
      return sections;
    }
    case "TG":
      return [
        {
          label: "Pilotage",
          items: [
            space.scopeType === "edition"
              ? item("Tableau de bord", "/dashboard/treasury", true)
              : dashboardItem,
          ],
        },
        {
          label: "Encaissements",
          items: [item("Paiements & reçus", "/dashboard/treasury/payments")],
        },
        {
          label: "Opérations",
          items: [
            item("Dépenses", "/dashboard/treasury/expenses"),
            item("Avances & reliquats", "/dashboard/treasury/advances"),
          ],
        },
        {
          label: "Suivi financier",
          items: [
            item("Budgets", "/dashboard/treasury/budgets"),
            item("Clôtures financières", "/dashboard/treasury/closures"),
          ],
        },
        ...(space.scopeType === "edition"
          ? [{ label: "Suivi opérationnel", items: [item("Présences", "/dashboard/attendance")] }]
          : []),
      ];
    case "ORG":
      return [
        {
          label: "Pilotage",
          items: [
            dashboardItem,
            ...(space.scopeType === "organization" ? [item("Projets & éditions", "/dashboard/projects")] : []),
          ],
        },
        {
          label: "Participants",
          items: [
            ...(space.scopeType === "edition" ? [item("Élèves & inscriptions", "/dashboard/students")] : []),
            ...(space.scopeType === "organization" ? [item("Demandes d’adhésion", "/dashboard/members")] : []),
          ],
        },
        {
          label: "Activités",
          items: [
            ...(space.scopeType === "edition" || space.scopeType === "group"
              ? [item("Pédagogie", "/dashboard/pedagogy")]
              : []),
            ...(space.scopeType === "edition" ? [item("Présences", "/dashboard/attendance")] : []),
          ],
        },
        ...(space.scopeType === "edition"
          ? [{ label: "Finances", items: [item("Paiements provisoires", "/dashboard/finance")] }]
          : []),
      ];
    case "BUR":
      return [
        { label: "Mon espace", items: [dashboardItem] },
        ...(space.scopeType === "edition"
          ? [{ label: "Présences", items: [item("Suivi des présences", "/dashboard/attendance")] }]
          : []),
      ];
    case "ENC_I":
    case "ENC_E":
      return [
        { label: "Mon espace", items: [dashboardItem] },
        ...(space.scopeType === "group" || space.scopeType === "edition"
          ? [
              { label: "Activités", items: [item("Pédagogie", "/dashboard/pedagogy")] },
              ...(space.scopeType === "edition"
                ? [{ label: "Présences", items: [item("Présences", "/dashboard/attendance")] }]
                : []),
            ]
          : []),
      ];
    default:
      return [{ label: "Mon espace", items: [dashboardItem] }];
  }
}

function isItemActive(pathname: string, item: MenuItem): boolean {
  const itemPath = new URL(item.href, "http://localhost").pathname;
  if (pathname === itemPath) return true;
  if (
    item.root &&
    ((itemPath === "/dashboard/space" && pathname === itemPath) ||
      (itemPath === "/dashboard/vice-presidency" && pathname.startsWith(`${itemPath}/transactions/`)))
  ) return true;
  if (pathname.startsWith("/dashboard/treasury/receipts/") && itemPath === "/dashboard/treasury/payments") return true;
  if (pathname.startsWith("/dashboard/treasury/expense-documents/") && itemPath === "/dashboard/treasury/expense-approvals") return true;
  return !item.root && pathname.startsWith(`${itemPath}/`);
}

export function DashboardWorkspaceSidebar({
  children,
  spaces,
  displayName,
  userEmail,
  accessError,
}: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = useMemo(() => new URLSearchParams(searchParams.toString()), [searchParams]);
  const activeSpace = activeSpaceForRoute(pathname, search, spaces);
  const sections = useMemo(() => activeSpace ? menuForSpace(activeSpace) : [], [activeSpace]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [spacePickerOpen, setSpacePickerOpen] = useState(false);
  const [utilityPanel, setUtilityPanel] = useState<"settings" | "help" | null>(null);

  if (!activeSpace) return <>{children}</>;

  const currentLabel = roleTitles[activeSpace.roleCode];
  const currentPage = sections.flatMap((section) => section.items)
    .find((entry) => isItemActive(pathname, entry))?.label ?? "Espace de travail";

  return (
    <div className="min-h-screen bg-[#F8FAFC] md:flex">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 md:hidden print:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-800 bg-[#0F172A] shadow-xl transition-[width,transform] duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 md:shadow-none md:print:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        } md:w-[17.5rem]`}
        aria-label={`Menu ${currentLabel}`}
      >
        <div className="border-b border-slate-800 px-4 pb-4 pt-5">
          <div className="flex items-center justify-between">
            <Link href={getWorkspaceDashboardHref(activeSpace)} className="flex min-w-0 items-center gap-3" aria-label="EPR Manager, tableau de bord">
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-600 text-[11px] font-black tracking-wide text-white shadow-sm" aria-hidden="true">
                EPR
                <span className="absolute inset-x-0 bottom-0 flex h-1">
                  <span className="w-1/3 bg-green-500" />
                  <span className="w-1/3 bg-yellow-400" />
                  <span className="w-1/3 bg-red-500" />
                </span>
              </span>
              <span>
                <span className="block text-[13px] font-extrabold tracking-[.08em] text-white">EPR MANAGER</span>
                <span className="mt-0.5 block text-[10px] font-semibold tracking-wide text-slate-400">ESPACE DE TRAVAIL</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Fermer le menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 md:hidden"
            >
              <span className="sr-only">Fermer le menu</span>
              <span aria-hidden="true" className="text-xl leading-none">×</span>
            </button>
          </div>

          <div className="relative mt-5">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
              <span className="text-[10px] font-extrabold tracking-[.13em] text-slate-400">ESPACE ACTIF</span>
            </div>
            <button
              type="button"
              aria-expanded={spacePickerOpen}
              onClick={() => setSpacePickerOpen((open) => !open)}
              className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-left transition hover:border-blue-500 hover:bg-slate-700"
            >
              <span className="min-w-0">
                <span className="block truncate text-[11px] font-extrabold tracking-wide text-white">{currentLabel}</span>
                <span className="mt-1 block truncate text-[10px] font-medium text-slate-300">{activeSpace.scopeLabel}</span>
              </span>
              <SidebarIcon name="chevron" className={`ml-2 h-4 w-4 shrink-0 text-slate-300 transition-transform ${spacePickerOpen ? "-rotate-90" : "rotate-90"}`} />
            </button>
            {spacePickerOpen && (
              <div className="absolute left-0 right-0 top-full z-20 mt-2 max-h-72 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-xl">
                {spaces.map((space) => (
                  <Link
                    key={`${space.roleCode}:${space.scopeType}:${space.scopeId}`}
                    href={getWorkspaceDashboardHref(space)}
                    onClick={() => {
                      setSpacePickerOpen(false);
                      setMobileOpen(false);
                    }}
                    className={`block rounded-lg border-l-2 px-3 py-2.5 transition hover:bg-green-50 ${
                      space.roleCode === activeSpace.roleCode && space.scopeId === activeSpace.scopeId
                        ? "border-blue-500 bg-blue-950/60"
                        : "border-transparent"
                    }`}
                  >
                    <span className="block text-[11px] font-extrabold tracking-wide text-white">{roleTitles[space.roleCode]}</span>
                    <span className="mt-1 block truncate text-[11px] text-slate-300">{space.scopeLabel}</span>
                  </Link>
                ))}
                {spaces.length === 0 && (
                  <p className="px-3 py-2 text-xs text-slate-300">Aucun autre espace disponible.</p>
                )}
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label={`Navigation ${currentLabel}`}>
          {accessError && (
            <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              Les autres espaces n’ont pas pu être vérifiés.
            </p>
          )}
          <p className="mb-3 px-3 text-[10px] font-extrabold tracking-[.15em] text-slate-500">
            NAVIGATION
          </p>
          <ul className="space-y-4">
            {sections.map((section) => {
              return (
                <li key={section.label} className="space-y-1">
                  <p className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-[.14em] text-slate-400">
                    {section.label}
                  </p>
                  <ul className="space-y-1">
                    {section.items.map((entry) => {
                      const active = isItemActive(pathname, entry);
                      return (
                        <li key={entry.href}>
                          <Link
                            href={entry.href}
                            onClick={() => {
                              setMobileOpen(false);
                              setSpacePickerOpen(false);
                            }}
                            aria-current={active ? "page" : undefined}
                            className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition ${
                              active
                                ? "bg-blue-600 font-bold text-white"
                                : "font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                            }`}
                          >
                            <SidebarIcon
                              name={entry.icon}
                              className={`h-[18px] w-[18px] shrink-0 ${active ? "text-white" : "text-slate-400"}`}
                            />
                            <span>{entry.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-slate-800 p-3">
          <div className="relative">
            {utilityPanel && (
              <section className="absolute bottom-full left-0 right-0 z-30 mb-2 rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-100 shadow-xl" aria-live="polite">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xs font-bold">{utilityPanel === "settings" ? "Préférences" : "Aide à la navigation"}</h2>
                  <button type="button" onClick={() => setUtilityPanel(null)} className="text-slate-400 hover:text-white" aria-label="Fermer">×</button>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-300">
                  {utilityPanel === "settings"
                    ? "Les préférences de l’espace seront disponibles ici."
                    : "Choisissez un module dans la navigation. Votre espace et votre périmètre déterminent les pages et actions accessibles."}
                </p>
              </section>
            )}
            <div className="mb-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setUtilityPanel((panel) => panel === "settings" ? null : "settings")}
                aria-expanded={utilityPanel === "settings"}
                className="flex flex-1 items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <SidebarIcon name="settings" className="h-[18px] w-[18px] shrink-0" />
                <span>Préférences</span>
              </button>
              <button
                type="button"
                onClick={() => setUtilityPanel((panel) => panel === "help" ? null : "help")}
                aria-expanded={utilityPanel === "help"}
                className="flex flex-1 items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <SidebarIcon name="help" className="h-[18px] w-[18px] shrink-0" />
                <span>Aide</span>
              </button>
            </div>
          </div>
          <div className="mb-2 flex min-w-0 items-center gap-3 rounded-xl px-2 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-extrabold text-white">
              {initials(displayName)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold text-white">{displayName}</span>
              <span className="mt-0.5 block truncate text-[10px] text-slate-400">{activeSpace.roleLabel}</span>
            </span>
          </div>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-bold text-slate-300 transition hover:bg-red-950 hover:text-red-300"
            >
              <SidebarIcon name="logout" className="h-[18px] w-[18px] shrink-0" />
              <span>Déconnexion</span>
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex min-h-[4.5rem] items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 shadow-sm backdrop-blur md:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Ouvrir le menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
            >
              <SidebarIcon name="grid" />
            </button>
            <span className="hidden h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-[10px] font-black tracking-wide text-white sm:flex" aria-hidden="true">EPR</span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-500">EPR Manager <span className="mx-1 text-slate-300">/</span> {currentLabel}</p>
              <h1 className="truncate text-sm font-bold text-slate-950 md:text-base">{currentPage}</h1>
            </div>
          </div>
          <details className="relative shrink-0">
            <summary
              className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-50 [&::-webkit-details-marker]:hidden"
              aria-label="Ouvrir le menu du profil"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-xs font-extrabold text-blue-800">{initials(displayName)}</span>
              <span className="hidden max-w-40 text-left sm:block">
                <span className="block truncate text-xs font-bold text-slate-900">{displayName}</span>
                <span className="block truncate text-[10px] text-slate-500">{activeSpace.roleLabel}</span>
              </span>
              <SidebarIcon name="chevron" className="hidden h-4 w-4 rotate-90 text-slate-400 sm:block" />
            </summary>
            <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              <div className="border-b border-slate-100 px-3 py-2">
                <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{userEmail}</p>
                <p className="mt-2 text-xs font-semibold text-blue-700">{activeSpace.roleLabel}</p>
              </div>
              <form action="/auth/signout" method="post">
                <button type="submit" className="mt-1 w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700">
                  Déconnexion
                </button>
              </form>
            </div>
          </details>
        </header>
        {children}
      </div>
    </div>
  );
}

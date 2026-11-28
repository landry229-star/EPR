export const spaceRoleCodes = [
  "PRES",
  "VP",
  "ORG",
  "SG",
  "TG",
  "BUR",
  "ENC_I",
  "ENC_E",
  "COL",
  "PAR",
  "STU",
  "MEM",
  "ADMIN_TECH",
] as const;

export type SpaceRoleCode = (typeof spaceRoleCodes)[number];
export type SpaceScopeType = "organization" | "project" | "edition" | "group";

export interface SpaceModule {
  id: string;
  title: string;
  description: string;
  href: string | null;
}

export interface SpaceDefinition {
  title: string;
  summary: string;
  modules: readonly SpaceModule[];
}

const moduleCatalog = {
  projects: {
    id: "projects",
    title: "Projets & éditions",
    description: "Préparer les projets, suivre leur état et consulter les éditions.",
    href: "/dashboard/projects",
  },
  students: {
    id: "students",
    title: "Élèves & inscriptions",
    description: "Consulter les dossiers et préparer les inscriptions.",
    href: "/dashboard/students",
  },
  pedagogy: {
    id: "pedagogy",
    title: "Pédagogie",
    description: "Consulter les évaluations et préparer les activités pédagogiques.",
    href: "/dashboard/pedagogy",
  },
  attendance: {
    id: "attendance",
    title: "Présences",
    description: "Planifier les séances et suivre les pointages autorisés.",
    href: "/dashboard/attendance",
  },
  finance: {
    id: "finance",
    title: "Trésorerie",
    description: "Consulter les paiements selon votre rôle et votre périmètre.",
    href: "/dashboard/finance",
  },
  membership: {
    id: "membership",
    title: "Adhésions",
    description: "Examiner les demandes d’adhésion et leur activation.",
    href: "/dashboard/members",
  },
} satisfies Record<string, SpaceModule>;

const comingSoon = (id: string, title: string, description: string): SpaceModule => ({
  id,
  title,
  description,
  href: null,
});

export const spaceDefinitions: Record<SpaceRoleCode, SpaceDefinition> = {
  PRES: {
    title: "Espace Présidence",
    summary: "Pilotage, arbitrages et supervision institutionnelle.",
    modules: [
      {
        id: "presidency",
        title: "Pilotage de la Présidence",
        description: "Suivre les projets, éditions, réunions et procès-verbaux de votre organisation.",
        href: "/dashboard/presidency",
      },
      {
        id: "reports",
        title: "Rapports & supervision",
        description: "Consulter les indicateurs institutionnels et exporter les transactions autorisées.",
        href: "/dashboard/presidency/reports",
      },
      {
        id: "financial-closure",
        title: "Revue des clôtures",
        description: "Examiner les dossiers de clôture financière transmis après inspection.",
        href: "/dashboard/treasury/closures",
      },
      {
        id: "financial-approvals",
        title: "Accords sur les dépenses",
        description: "Enregistrer l’accord écrit requis au montant des demandes soumises.",
        href: "/dashboard/treasury/expense-approvals",
      },
    ],
  },
  VP: {
    title: "Espace Vice-présidence",
    summary: "Inspection et consultation des informations relevant de votre mandat.",
    modules: [
      {
        id: "financial-inspection",
        title: "Inspection financière",
        description: "Consulter les opérations, avances, budgets et constats de l’édition en lecture seule.",
        href: "/dashboard/vice-presidency",
      },
      {
        id: "inspection-advances",
        title: "Avances & budgets",
        description: "Suivre les échéances, reliquats et consommations budgétaires autorisés.",
        href: "/dashboard/vice-presidency/advances",
      },
      {
        id: "inspection-history",
        title: "Historique des inspections",
        description: "Tracer les constats, demandes d’explication et réponses.",
        href: "/dashboard/vice-presidency/history",
      },
      {
        id: "financial-closure",
        title: "Inspection des clôtures",
        description: "Inspecter les rapprochements financiers soumis par le Trésorier général.",
        href: "/dashboard/treasury/closures",
      },
    ],
  },
  ORG: {
    title: "Espace Organisation générale",
    summary: "Préparation et coordination des activités opérationnelles.",
    modules: [
      moduleCatalog.projects,
      moduleCatalog.students,
      moduleCatalog.pedagogy,
      moduleCatalog.attendance,
      moduleCatalog.finance,
      moduleCatalog.membership,
      comingSoon("assignments", "Groupes & affectations", "Organisation des groupes et des équipes."),
    ],
  },
  SG: {
    title: "Espace Secrétariat général",
    summary: "Administration institutionnelle, réunions, décisions et archives.",
    modules: [
      moduleCatalog.attendance,
      {
        id: "meetings",
        title: "Réunions & procès-verbaux",
        description: "Préparer les réunions et rédiger les procès-verbaux versionnés.",
        href: "/dashboard/secretariat/meetings",
      },
      {
        id: "decisions",
        title: "Registre des décisions",
        description: "Affecter les décisions adoptées et suivre leur exécution.",
        href: "/dashboard/secretariat/decisions",
      },
      {
        id: "requests",
        title: "Demandes administratives",
        description: "Traiter les demandes reçues dans le périmètre de l’organisation.",
        href: "/dashboard/secretariat/requests",
      },
      {
        id: "archives",
        title: "Documents & archives",
        description: "Classer et consulter les documents institutionnels autorisés.",
        href: "/dashboard/secretariat/archives",
      },
      {
        id: "financial-closure",
        title: "Vérification des clôtures",
        description: "Vérifier le rapprochement financier avant l’inspection.",
        href: "/dashboard/treasury/closures",
      },
      {
        id: "financial-approvals",
        title: "Accords sur les dépenses",
        description: "Enregistrer l’accord écrit requis au montant des demandes soumises.",
        href: "/dashboard/treasury/expense-approvals",
      },
    ],
  },
  TG: {
    title: "Espace Trésorerie générale",
    summary: "Suivi des recettes et opérations financières autorisées.",
    modules: [
      {
        id: "treasury",
        title: "Tableau de bord trésorerie",
        description: "Piloter les recettes, paiements à rapprocher, avances et clôtures.",
        href: "/dashboard/treasury",
      },
      {
        id: "treasury-payments",
        title: "Paiements & reçus",
        description: "Enregistrer les encaissements, émettre et réimprimer les reçus.",
        href: "/dashboard/treasury/payments",
      },
      {
        id: "treasury-expenses",
        title: "Dépenses autorisées",
        description: "Exécuter les demandes avec les deux accords écrits requis.",
        href: "/dashboard/treasury/expenses",
      },
      {
        id: "treasury-advances",
        title: "Avances & reliquats",
        description: "Suivre les avances autorisées et leurs échéances.",
        href: "/dashboard/treasury/advances",
      },
      {
        id: "treasury-budgets",
        title: "Budgets",
        description: "Consulter les enveloppes prévues, engagées et consommées.",
        href: "/dashboard/treasury/budgets",
      },
      {
        id: "treasury-closures",
        title: "Clôtures financières",
        description: "Préparer les rapprochements périodiques.",
        href: "/dashboard/treasury/closures",
      },
      moduleCatalog.attendance,
    ],
  },
  BUR: {
    title: "Espace Membre du bureau",
    summary: "Accès aux tâches, documents et décisions liés à votre mandat.",
    modules: [
      moduleCatalog.attendance,
      comingSoon("tasks", "Mes tâches & délégations", "Suivre les actions qui vous sont confiées."),
      comingSoon("meetings", "Réunions & votes", "Consulter les réunions, documents et décisions."),
    ],
  },
  ENC_I: {
    title: "Espace Encadreur interne",
    summary: "Activités pédagogiques dans les groupes qui vous sont affectés.",
    modules: [
      moduleCatalog.pedagogy,
      comingSoon("groups", "Mes groupes & élèves", "Consulter uniquement vos groupes affectés."),
      comingSoon("sessions", "Séances & présences", "Préparer une séance et suivre les pointages autorisés."),
    ],
  },
  ENC_E: {
    title: "Espace Encadreur externe",
    summary: "Votre mission, votre planning et les ressources autorisées.",
    modules: [
      moduleCatalog.pedagogy,
      comingSoon("mission", "Ma mission & mon planning", "Consulter votre affectation temporaire."),
      comingSoon("reports", "Présence & compte rendu", "Transmettre un compte rendu dans votre périmètre."),
    ],
  },
  COL: {
    title: "Espace Collaborateur",
    summary: "Tâches et livrables associés à vos affectations actives.",
    modules: [
      comingSoon("tasks", "Mes tâches", "Consulter les tâches qui vous sont confiées."),
      comingSoon("deliverables", "Documents & livrables", "Déposer les pièces liées à vos tâches."),
    ],
  },
  PAR: {
    title: "Espace Parent / responsable légal",
    summary: "Suivi des enfants dont le lien a été vérifié.",
    modules: [
      comingSoon("children", "Mes enfants", "Les informations ne sont disponibles qu’après vérification du lien."),
      comingSoon("requests", "Demandes administratives", "Suivre vos demandes dans un espace privé."),
    ],
  },
  STU: {
    title: "Espace Élève",
    summary: "Planning, activités et résultats publiés qui vous concernent.",
    modules: [
      comingSoon("planning", "Mon planning", "Consulter les séances de votre groupe."),
      comingSoon("learning", "Exercices & résultats", "Accéder aux contenus publiés pour votre compte."),
    ],
  },
  MEM: {
    title: "Espace Membre",
    summary: "Informations et activités accessibles aux membres de l’organisation.",
    modules: [
      comingSoon("news", "Actualités & documents", "Consulter les communications et documents qui vous sont destinés."),
      comingSoon("profile", "Mon profil membre", "Gérer les informations personnelles autorisées."),
    ],
  },
  ADMIN_TECH: {
    title: "Espace Administration technique",
    summary: "Outils techniques sans attribution implicite de droits métier.",
    modules: [
      comingSoon("accounts", "Comptes & accès techniques", "Administrer les accès techniques approuvés."),
      comingSoon("audit", "Journaux & incidents", "Consulter les journaux techniques autorisés."),
      comingSoon("integrations", "Synchronisation & intégrations", "Suivre les appareils et les services connectés."),
    ],
  },
};

export function getSpaceModules(
  roleCode: SpaceRoleCode,
  scopeType: SpaceScopeType,
): readonly SpaceModule[] {
  return spaceDefinitions[roleCode].modules.filter((module) => {
    if (module.href === null) return true;
    if (module.id === "presidency") return scopeType === "organization";
    if (module.id === "reports") return roleCode === "PRES" && scopeType === "organization";
    if (module.id === "financial-inspection") return scopeType === "edition";
    if (module.id === "financial-closure") return ["PRES", "SG", "VP"].includes(roleCode) && scopeType === "edition";
    if (module.id === "financial-approvals") return ["PRES", "SG"].includes(roleCode) && scopeType === "edition";
    if (module.id.startsWith("treasury")) return roleCode === "TG" && scopeType === "edition";
    if (["meetings", "decisions", "requests", "archives"].includes(module.id)) {
      return roleCode === "SG" && scopeType === "organization";
    }
    if (module.id === "membership") return scopeType === "organization";
    if (module.id === "students" || module.id === "attendance" || module.id === "finance") {
      return scopeType === "edition";
    }
    if (module.id === "pedagogy") {
      return roleCode === "ORG" ? scopeType === "edition" : scopeType === "group";
    }
    return true;
  });
}

export function isSpaceRoleCode(value: string): value is SpaceRoleCode {
  return spaceRoleCodes.some((roleCode) => roleCode === value);
}

export const spaceRoleLabels: Record<SpaceRoleCode, string> = {
  PRES: "Président",
  VP: "Vice-président",
  ORG: "Organisateur général",
  SG: "Secrétaire général",
  TG: "Trésorier général",
  BUR: "Membre du bureau",
  ENC_I: "Encadreur interne",
  ENC_E: "Encadreur externe",
  COL: "Collaborateur",
  PAR: "Parent / responsable légal",
  STU: "Élève",
  MEM: "Membre",
  ADMIN_TECH: "Administrateur technique",
};

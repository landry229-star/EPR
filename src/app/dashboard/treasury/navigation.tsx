import Link from "next/link";

const sections = [
  { href: "/dashboard/treasury", label: "Tableau de bord" },
  { href: "/dashboard/treasury/payments", label: "Paiements & reçus" },
  { href: "/dashboard/treasury/expenses", label: "Dépenses" },
  { href: "/dashboard/treasury/advances", label: "Avances" },
  { href: "/dashboard/treasury/budgets", label: "Budgets" },
  { href: "/dashboard/treasury/closures", label: "Clôtures" },
] as const;

export function TreasuryNavigation({
  editionId,
  activePath,
}: {
  editionId: string;
  activePath: string;
}) {
  return (
    <nav aria-label="Navigation de la Trésorerie générale" className="mt-6 flex gap-2 overflow-x-auto pb-2">
      {sections.map((section) => (
        <Link
          key={section.href}
          href={`${section.href}?editionId=${encodeURIComponent(editionId)}`}
          aria-current={section.href === activePath ? "page" : undefined}
          className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${
            section.href === activePath ? "bg-green-800 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-green-700 hover:text-green-800"
          }`}
        >
          {section.label}
        </Link>
      ))}
    </nav>
  );
}

export function TreasuryPage({
  editionId,
  activePath,
  children,
}: {
  editionId: string;
  activePath: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href={`/dashboard/space?role=TG&scope=edition&id=${encodeURIComponent(editionId)}`} className="text-sm font-bold text-green-800 hover:underline">← Espace Trésorerie générale</Link>
          <form action="/auth/signout" method="post"><button type="submit" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Déconnexion</button></form>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <TreasuryNavigation editionId={editionId} activePath={activePath} />
        {children}
      </div>
    </main>
  );
}

export function TreasuryAccessState({ error }: { error: boolean }) {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-12 text-slate-950">
      <section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <h1 className="text-xl font-bold text-amber-950">{error ? "Vérification des accès indisponible" : "Accès réservé à la Trésorerie générale"}</h1>
        <p className="mt-2 text-sm leading-6 text-amber-900">{error ? "Les rôles actifs n’ont pas pu être vérifiés." : "Aucune attribution active n’autorise cette édition."}</p>
        <Link href="/dashboard" className="mt-5 inline-flex rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white">Revenir à la sélection des espaces</Link>
      </section>
    </main>
  );
}

export function TreasuryHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="overflow-hidden rounded-3xl bg-[#073b2a] px-6 py-8 text-white sm:px-8">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-yellow-300">{eyebrow}</p>
      <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-emerald-50/80">{description}</p>
    </section>
  );
}

export function formatXof(amount: number | string | null | undefined) {
  const value = Number(amount ?? 0);
  return Number.isFinite(value)
    ? `${new Intl.NumberFormat("fr-FR").format(value)} FCFA`
    : "Montant indisponible";
}

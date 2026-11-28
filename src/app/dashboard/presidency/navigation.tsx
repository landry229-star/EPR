import Link from "next/link";
import { getPresidencyHref } from "@/lib/presidency";

const sections = [
  { href: "/dashboard/presidency", label: "Vue générale" },
  { href: "/dashboard/presidency/cases", label: "Dossiers d’arbitrage" },
  { href: "/dashboard/presidency/governance", label: "Gouvernance & bureau" },
  { href: "/dashboard/presidency/projects", label: "Projets & éditions" },
  { href: "/dashboard/presidency/reports", label: "Rapports financiers" },
] as const;

export function PresidencyNavigation({
  organizationId,
  activePath,
}: {
  organizationId: string;
  activePath: string;
}) {
  return (
    <nav aria-label="Navigation de l’espace Présidence" className="mt-6 flex gap-2 overflow-x-auto pb-2">
      {sections.map((section) => (
        <Link
          key={section.href}
          href={getPresidencyHref(section.href, organizationId)}
          aria-current={section.href === activePath ? "page" : undefined}
          className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${
            section.href === activePath
              ? "bg-green-800 text-white"
              : "border border-slate-200 bg-white text-slate-700 hover:border-green-700 hover:text-green-800"
          }`}
        >
          {section.label}
        </Link>
      ))}
    </nav>
  );
}

export function PresidencyAccessState({ error }: { error: boolean }) {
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

export function PresidencyPageHeading({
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

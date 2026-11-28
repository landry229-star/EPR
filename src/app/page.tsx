import Link from "next/link";

const modules = [
  {
    title: "Projets & éditions",
    description: "Organisez les TD, cours de vacances, missions et éditions avec leurs équipes, calendriers et objectifs.",
    letter: "P",
    color: "bg-emerald-50 text-emerald-800",
  },
  {
    title: "Élèves & inscriptions",
    description: "Centralisez les dossiers, pièces, responsables vérifiés, groupes et historiques d’inscription.",
    letter: "É",
    color: "bg-amber-50 text-amber-800",
  },
  {
    title: "Pédagogie",
    description: "Gérez les exercices, évaluations, difficultés, notes validées et bulletins publiés.",
    letter: "Pé",
    color: "bg-sky-50 text-sky-800",
  },
  {
    title: "Présences",
    description: "Suivez les séances, pointages, retards, justificatifs et corrections historisées.",
    letter: "Pr",
    color: "bg-violet-50 text-violet-800",
  },
  {
    title: "Finances",
    description: "Traitez les frais, paiements, reçus, dépenses approuvées, avances et rapprochements.",
    letter: "F",
    color: "bg-rose-50 text-rose-800",
  },
  {
    title: "Gouvernance",
    description: "Préparez les réunions, procès-verbaux, décisions, votes et continuité des mandats.",
    letter: "G",
    color: "bg-stone-100 text-stone-800",
  },
];

const principles = [
  {
    number: "01",
    title: "Moindre privilège",
    description: "Chaque acteur reçoit uniquement les actions nécessaires à sa mission et à son périmètre.",
  },
  {
    number: "02",
    title: "Traçabilité complète",
    description: "Les opérations sensibles, modifications et validations conservent auteur, date et motif.",
  },
  {
    number: "03",
    title: "Périmètre vérifié",
    description: "Organisation, projet, édition et groupe restent isolés et contrôlés sur chaque accès.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f8faf7] text-slate-950">
      <a href="#contenu" className="fixed left-4 top-4 z-50 -translate-y-20 rounded-lg bg-white px-4 py-2 text-sm font-bold text-green-950 shadow-lg focus:translate-y-0">
        Aller au contenu
      </a>
      <header className="absolute inset-x-0 top-0 z-30 border-b border-white/10 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
          <Link href="/" className="flex items-center gap-3" aria-label="EPR Manager, accueil">
            <span className="flex h-10 w-10 overflow-hidden rounded-full border-2 border-white/80 shadow-sm" aria-hidden="true">
              <span className="h-full w-1/3 bg-green-600" />
              <span className="h-full w-1/3 bg-yellow-400" />
              <span className="h-full w-1/3 bg-red-600" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-none">EPR Manager</span>
              <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[.16em] text-white/65">Gestion institutionnelle</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-semibold md:flex" aria-label="Navigation principale">
            <a href="#apropos" className="transition hover:text-yellow-300">À propos</a>
            <a href="#modules" className="transition hover:text-yellow-300">Modules</a>
            <a href="#fonctionnement" className="transition hover:text-yellow-300">Fonctionnement</a>
            <a href="#securite" className="transition hover:text-yellow-300">Sécurité</a>
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/inscription" className="hidden rounded-xl border border-white/35 bg-white/10 px-4 py-2.5 text-sm font-bold backdrop-blur-sm transition hover:bg-white hover:text-green-950 sm:inline-flex">
              Demander une adhésion
            </Link>
            <Link href="/login" className="rounded-xl border border-white/35 bg-white/10 px-4 py-2.5 text-sm font-bold backdrop-blur-sm transition hover:bg-white hover:text-green-950">
              Se connecter
            </Link>
          </div>

          <nav className="absolute left-5 right-5 top-[76px] flex justify-center gap-4 rounded-xl border border-white/10 bg-[#073b2a]/95 px-3 py-2 text-xs font-bold text-white md:hidden" aria-label="Navigation mobile">
            <a href="#apropos" className="py-1">À propos</a>
            <a href="#modules" className="py-1">Modules</a>
            <a href="#securite" className="py-1">Sécurité</a>
            <Link href="/inscription" className="py-1 text-yellow-300">Adhésion</Link>
          </nav>
        </div>
      </header>

      <section id="contenu" className="relative isolate min-h-[720px] overflow-hidden bg-[#073b2a] text-white">
        <div className="absolute inset-0" aria-hidden="true">
          <div className="absolute -right-40 -top-52 h-[520px] w-[520px] rounded-full border-[78px] border-white/[0.055]" />
          <div className="absolute -bottom-72 -left-40 h-[620px] w-[620px] rounded-full border-[90px] border-yellow-300/[0.06]" />
          <div className="absolute right-[12%] top-36 h-28 w-28 rotate-12 rounded-[28px] border border-white/10" />
          <div className="absolute right-[29%] top-[58%] h-16 w-16 -rotate-12 rounded-2xl bg-white/[0.035]" />
        </div>

        <div className="mx-auto grid min-h-[720px] max-w-7xl items-center gap-12 px-5 pb-16 pt-32 sm:px-8 lg:grid-cols-[1.08fr_.92fr] lg:px-10">
          <div className="relative max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-4 py-2 text-xs font-bold uppercase tracking-[.16em] text-emerald-100">
              <span className="h-2 w-2 rounded-full bg-yellow-300" />
              Plateforme centrale EPR
            </div>
            <h1 className="mt-7 max-w-3xl text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-[72px]">
              Organiser avec méthode.
              <span className="mt-2 block text-yellow-300">Agir avec confiance.</span>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-8 text-emerald-50/80">
              EPR Manager réunit les activités, les membres, les dossiers, les opérations financières et les décisions de l’association dans un environnement sécurisé et traçable.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className="inline-flex h-[52px] items-center justify-center rounded-xl bg-yellow-300 px-6 text-sm font-extrabold text-green-950 shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-yellow-200">
                Accéder à mon espace
              </Link>
              <Link href="/inscription" className="inline-flex h-[52px] items-center justify-center rounded-xl border border-white/20 bg-white/[0.07] px-6 text-sm font-bold text-white transition hover:bg-white/15">
                Demander une adhésion
              </Link>
              <a href="#modules" className="inline-flex h-[52px] items-center justify-center rounded-xl border border-white/20 bg-white/[0.07] px-6 text-sm font-bold text-white transition hover:bg-white/15">
                Découvrir les modules
              </a>
            </div>

            <div className="mt-12 grid max-w-xl grid-cols-3 gap-3 border-t border-white/10 pt-6">
              <div>
                <p className="text-2xl font-bold">TD · Vacances · Missions</p>
                <p className="mt-1 text-xs text-emerald-100/65">activités organisées</p>
              </div>
              <div>
                <p className="text-2xl font-bold">RLS</p>
                <p className="mt-1 text-xs text-emerald-100/65">accès contrôlé</p>
              </div>
              <div>
                <p className="text-2xl font-bold">PWA</p>
                <p className="mt-1 text-xs text-emerald-100/65">continuité hors ligne</p>
              </div>
            </div>
          </div>

          <div className="relative hidden lg:block">
            <div className="relative mx-auto max-w-[470px] rotate-[1deg] rounded-[28px] border border-white/15 bg-white/[0.09] p-4 shadow-2xl backdrop-blur-md">
              <div className="rounded-[20px] bg-white p-5 text-slate-950 shadow-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[.14em] text-green-800">Vue institutionnelle</p>
                    <p className="mt-1 font-bold">Activités en cours</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">Aperçu</span>
                </div>
                <div className="mt-5 space-y-3">
                  {["Cours de vacances", "Travaux dirigés", "Mission communautaire", "Examen blanc"].map((item, index) => (
                    <div key={item} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
                      <span className={`h-10 w-10 rounded-xl ${index % 2 === 0 ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"} flex items-center justify-center text-xs font-bold`}>{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold">{item}</p>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-green-700" style={{ width: `${72 - index * 8}%` }} /></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="apropos" className="border-b border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:px-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-green-800">À propos</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Une plateforme pensée pour l’organisation EPR.</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["Activités", "TD, cours de vacances et missions réunis dans un même environnement."],
              ["Éditions", "Chaque édition conserve ses inscriptions, présences, résultats et finances."],
              ["Responsabilités", "Chaque acteur travaille dans son périmètre avec un historique vérifiable."],
            ].map(([title, description]) => (
              <article key={title} className="border-l-2 border-green-700 pl-5">
                <h3 className="font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="modules" className="scroll-mt-24 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-green-800">Un espace unifié</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Tous les domaines essentiels, reliés entre eux.</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Chaque module conserve ses responsabilités propres tout en partageant identité, périmètre, audit et traçabilité.</p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <article key={module.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-green-200 hover:shadow-lg">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-extrabold ${module.color}`}>{module.letter}</span>
                <h3 className="mt-5 text-lg font-bold">{module.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{module.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="fonctionnement" className="scroll-mt-24 bg-white py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[.82fr_1.18fr] lg:px-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-green-800">Fonctionnement</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Des opérations structurées, du début jusqu’à l’archive.</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Les workflows vérifient les préconditions, enregistrent les décisions et empêchent les changements silencieux.</p>
            <Link href="/login" className="mt-7 inline-flex rounded-xl bg-green-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-green-900">Ouvrir EPR Manager</Link>
          </div>

          <div className="grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-2">
            {[
              ["Préparer", "Créer, affecter, paramétrer et vérifier les données nécessaires."],
              ["Valider", "Séparer saisie, approbation, publication ou exécution."],
              ["Exécuter", "Tracer l’acteur, le périmètre, la date et les justificatifs."],
              ["Archiver", "Conserver l’historique et préserver les états terminés."],
            ].map(([title, description], index) => (
              <article key={title} className="bg-white p-6 sm:p-8">
                <span className="text-xs font-extrabold text-green-700">0{index + 1}</span>
                <h3 className="mt-3 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="securite" className="scroll-mt-24 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="rounded-3xl bg-[#0b3528] px-6 py-10 text-white sm:px-10 sm:py-12 lg:px-12">
            <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr] lg:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.18em] text-yellow-300">Sécurité par conception</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Accéder moins, contrôler davantage.</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {principles.map((principle) => (
                  <article key={principle.number} className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                    <span className="text-xs font-extrabold text-yellow-300">{principle.number}</span>
                    <h3 className="mt-3 font-bold">{principle.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-emerald-50/70">{principle.description}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 text-sm text-slate-500 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10">
          <div>
            <p className="font-bold text-slate-800">EPR Manager</p>
            <p className="mt-1">Ensemble – PROGRÈS – RÉUSSITE</p>
          </div>
          <nav className="flex flex-wrap gap-5" aria-label="Liens secondaires">
            <a href="#apropos" className="transition hover:text-green-800">À propos</a>
            <a href="#modules" className="transition hover:text-green-800">Modules</a>
            <Link href="/login" className="font-bold text-green-800 transition hover:text-green-950">Connexion</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}

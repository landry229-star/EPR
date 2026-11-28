import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "EPR Manager — Ensemble – PROGRÈS – RÉUSSITE",
    template: "%s | EPR Manager",
  },
  description:
    "Plateforme centrale de gestion des activités, élèves, présences, pédagogie, finances et gouvernance de l’association Ensemble – PROGRÈS – RÉUSSITE.",
  keywords: [
    "EPR Manager",
    "gestion association",
    "travaux dirigés",
    "cours de vacances",
    "missions",
    "présences",
    "pédagogie",
    "gouvernance",
  ],
  openGraph: {
    title: "EPR Manager",
    description:
      "Organiser avec méthode. Agir avec confiance.",
    type: "website",
    locale: "fr_FR",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

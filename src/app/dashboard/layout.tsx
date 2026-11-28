import { Suspense } from "react";
import { getAvailableSpaces } from "@/lib/spaces";
import { DashboardWorkspaceSidebar } from "./workspace-sidebar";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const access = await getAvailableSpaces();

  return (
    <Suspense fallback={children}>
      <DashboardWorkspaceSidebar
        spaces={access.spaces}
        displayName={access.displayName}
        userEmail={access.userEmail}
        accessError={access.error}
      >
        {children}
      </DashboardWorkspaceSidebar>
    </Suspense>
  );
}

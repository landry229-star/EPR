import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const projectIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function redirectTo(request: NextRequest, projectId: string, error?: string) {
  const path = `/dashboard/projects/${projectId}${error ? `?error=${error}` : ""}`;
  return NextResponse.redirect(new URL(path, request.url), 303);
}

export async function POST(request: NextRequest) {
  let projectId = "";

  try {
    const form = await request.formData();
    projectId = String(form.get("projectId") ?? "");
    const reference = String(form.get("reference") ?? "").trim().toUpperCase();
    const name = String(form.get("name") ?? "").trim();

    if (!projectIdPattern.test(projectId)) {
      return NextResponse.redirect(new URL("/dashboard/projects?error=invalid", request.url), 303);
    }
    if (!reference || reference.length > 64 || !name || name.length > 160) {
      return redirectTo(request, projectId, "invalid");
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) return redirectTo(request, projectId, "server");
    if (!userData.user) return NextResponse.redirect(new URL("/login", request.url), 303);

    const { error: insertError } = await supabase
      .schema("projects")
      .from("editions")
      .insert({
        project_id: projectId,
        reference,
        name,
        status: "brouillon",
      });

    if (insertError) {
      if (insertError.code === "42501") return redirectTo(request, projectId, "forbidden");
      if (insertError.code === "23505") return redirectTo(request, projectId, "duplicate");
      return redirectTo(request, projectId, "server");
    }

    return redirectTo(request, projectId);
  } catch {
    return projectIdPattern.test(projectId)
      ? redirectTo(request, projectId, "server")
      : NextResponse.redirect(new URL("/dashboard/projects", request.url), 303);
  }
}

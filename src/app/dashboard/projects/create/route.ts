import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function redirectTo(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url), 303);
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const reference = String(form.get("reference") ?? "").trim().toUpperCase();
    const name = String(form.get("name") ?? "").trim();

    if (!reference || reference.length > 64 || !name || name.length > 160) {
      return redirectTo(request, "/dashboard/projects/new?error=invalid");
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) {
      return redirectTo(request, "/dashboard/projects/new?error=server");
    }
    if (!userData.user) {
      return redirectTo(request, "/login");
    }

    const { data: profile, error: profileError } = await supabase
      .schema("identity")
      .from("profiles")
      .select("organization_id")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();

    if (profileError) {
      return redirectTo(request, "/dashboard/projects/new?error=server");
    }
    if (!profile) {
      return redirectTo(request, "/dashboard/projects/new?error=profile");
    }

    const { data: project, error: insertError } = await supabase
      .schema("projects")
      .from("projects")
      .insert({
        organization_id: profile.organization_id,
        reference,
        name,
        status: "brouillon",
      })
      .select("id")
      .single();

    if (insertError) {
      if (insertError.code === "42501") {
        return redirectTo(request, "/dashboard/projects/new?error=forbidden");
      }
      if (insertError.code === "23505") {
        return redirectTo(request, "/dashboard/projects/new?error=duplicate");
      }
      return redirectTo(request, "/dashboard/projects/new?error=server");
    }

    return redirectTo(request, `/dashboard/projects/${project.id}`);
  } catch {
    return redirectTo(request, "/dashboard/projects/new?error=server");
  }
}

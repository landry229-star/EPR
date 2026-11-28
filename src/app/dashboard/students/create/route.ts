import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function redirectTo(request: NextRequest, error?: string) {
  return NextResponse.redirect(
    new URL(`/dashboard/students${error ? `?error=${error}` : ""}`, request.url),
    303,
  );
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const studentId = String(form.get("studentId") ?? "");
    const editionId = String(form.get("editionId") ?? "");

    if (!uuidPattern.test(studentId) || !uuidPattern.test(editionId)) {
      return redirectTo(request, "invalid");
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) return redirectTo(request, "server");
    if (!userData.user) return NextResponse.redirect(new URL("/login", request.url), 303);

    const { error: insertError } = await supabase
      .schema("students")
      .from("registrations")
      .insert({
        student_id: studentId,
        edition_id: editionId,
        status: "brouillon",
        duplicate_confirmed: false,
        required_documents_present: false,
        group_compatible: false,
      });

    if (insertError) {
      if (insertError.code === "42501") return redirectTo(request, "forbidden");
      if (insertError.code === "23505") return redirectTo(request, "duplicate");
      return redirectTo(request, "server");
    }

    return redirectTo(request);
  } catch {
    return redirectTo(request, "server");
  }
}

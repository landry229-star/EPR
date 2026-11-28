import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const title = String(form.get("title") ?? "").trim();
    const editionId = String(form.get("editionId") ?? "");
    const groupId = String(form.get("groupId") ?? "");

    if (!title || title.length > 160 || !uuidPattern.test(editionId) || !uuidPattern.test(groupId)) {
      return NextResponse.redirect(new URL("/dashboard/pedagogy?error=invalid", request.url), 303);
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) {
      return NextResponse.redirect(new URL("/dashboard/pedagogy?error=server", request.url), 303);
    }
    if (!userData.user) {
      return NextResponse.redirect(new URL("/login", request.url), 303);
    }

    const { error: insertError } = await supabase
      .schema("pedagogy")
      .from("assessments")
      .insert({
        edition_id: editionId,
        group_id: groupId,
        title,
        status: "brouillon",
      });

    if (insertError) {
      if (insertError.code === "42501") {
        return NextResponse.redirect(new URL("/dashboard/pedagogy?error=forbidden", request.url), 303);
      }
      return NextResponse.redirect(new URL("/dashboard/pedagogy?error=server", request.url), 303);
    }

    return NextResponse.redirect(new URL("/dashboard/pedagogy", request.url), 303);
  } catch {
    return NextResponse.redirect(new URL("/dashboard/pedagogy?error=server", request.url), 303);
  }
}

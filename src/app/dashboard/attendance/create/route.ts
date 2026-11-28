import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const title = String(form.get("title") ?? "").trim();
    const editionId = String(form.get("editionId") ?? "");
    const groupId = String(form.get("groupId") ?? "");

    if (!title || title.length > 160 || !uuidPattern.test(editionId) || (groupId && !uuidPattern.test(groupId))) {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=invalid", request.url), 303);
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=server", request.url), 303);
    }
    if (!userData.user) {
      return NextResponse.redirect(new URL("/login", request.url), 303);
    }

    const { error: insertError } = await supabase
      .schema("attendance")
      .from("sessions")
      .insert({
        edition_id: editionId,
        group_id: groupId || null,
        title,
        status: "planifiee",
      });

    if (insertError) {
      return NextResponse.redirect(
        new URL(insertError.code === "42501" ? "/dashboard/attendance?error=forbidden" : "/dashboard/attendance?error=server", request.url),
        303,
      );
    }

    return NextResponse.redirect(new URL("/dashboard/attendance", request.url), 303);
  } catch {
    return NextResponse.redirect(new URL("/dashboard/attendance?error=server", request.url), 303);
  }
}

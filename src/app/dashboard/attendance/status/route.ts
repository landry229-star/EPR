import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const sessionId = String(form.get("sessionId") ?? "");
    const nextStatus = String(form.get("status") ?? "");

    if (!uuidPattern.test(sessionId) || !["ouverte", "cloturee"].includes(nextStatus)) {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=invalid", request.url), 303);
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) return NextResponse.redirect(new URL("/dashboard/attendance?error=server", request.url), 303);
    if (!userData.user) return NextResponse.redirect(new URL("/login", request.url), 303);

    const { data: session, error: sessionError } = await supabase
      .schema("attendance")
      .from("sessions")
      .select("id, status")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessionError || !session) {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=invalid", request.url), 303);
    }

    const validTransition =
      (session.status === "planifiee" && nextStatus === "ouverte") ||
      (session.status === "ouverte" && nextStatus === "cloturee");

    if (!validTransition) {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=invalid", request.url), 303);
    }

    const { error: updateError } = await supabase
      .schema("attendance")
      .from("sessions")
      .update({
        status: nextStatus,
        ...(nextStatus === "ouverte" ? { starts_at: new Date().toISOString() } : { ends_at: new Date().toISOString() }),
      })
      .eq("id", sessionId);

    if (updateError) {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=forbidden", request.url), 303);
    }

    return NextResponse.redirect(new URL("/dashboard/attendance", request.url), 303);
  } catch {
    return NextResponse.redirect(new URL("/dashboard/attendance?error=server", request.url), 303);
  }
}

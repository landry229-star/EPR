import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses = ["present", "absent", "retard", "absence_justifiee", "absence_injustifiee", "excuse"];

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const sessionId = String(form.get("sessionId") ?? "");
    const participantId = String(form.get("participantId") ?? "");
    const attendanceStatus = String(form.get("attendanceStatus") ?? "");

    if (!uuidPattern.test(sessionId) || !uuidPattern.test(participantId) || !statuses.includes(attendanceStatus)) {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=invalid", request.url), 303);
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) return NextResponse.redirect(new URL("/dashboard/attendance?error=server", request.url), 303);
    if (!userData.user) return NextResponse.redirect(new URL("/login", request.url), 303);

    const [{ data: profile }, { data: session }] = await Promise.all([
      supabase.schema("identity").from("profiles").select("id, organization_id").eq("auth_user_id", userData.user.id).maybeSingle(),
      supabase.schema("attendance").from("sessions").select("id, edition_id, status").eq("id", sessionId).maybeSingle(),
    ]);

    if (!profile || !session || session.status !== "ouverte") {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=invalid", request.url), 303);
    }

    const { data: student } = await supabase
      .schema("students")
      .from("students")
      .select("id")
      .eq("id", participantId)
      .eq("organization_id", profile.organization_id)
      .is("deleted_at", null)
      .maybeSingle();

    if (!student) {
      return NextResponse.redirect(new URL("/dashboard/attendance?error=invalid", request.url), 303);
    }

    const { error: insertError } = await supabase
      .schema("attendance")
      .from("attendance_records")
      .insert({
        session_id: sessionId,
        participant_type: "student",
        participant_id: participantId,
        status: attendanceStatus,
        recorded_by: profile.id,
      });

    if (insertError) {
      return NextResponse.redirect(
        new URL(insertError.code === "23505" ? "/dashboard/attendance?error=duplicate" : insertError.code === "42501" ? "/dashboard/attendance?error=forbidden" : "/dashboard/attendance?error=server", request.url),
        303,
      );
    }

    return NextResponse.redirect(new URL("/dashboard/attendance", request.url), 303);
  } catch {
    return NextResponse.redirect(new URL("/dashboard/attendance?error=server", request.url), 303);
  }
}

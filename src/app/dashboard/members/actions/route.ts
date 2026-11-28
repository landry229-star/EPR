import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const id = String(form.get("id") ?? "");
    const status = String(form.get("status") ?? "");
    const motive = String(form.get("motive") ?? "").trim();

    if (!id || !["en_verification", "approuvee", "rejetee"].includes(status)) {
      return NextResponse.redirect(new URL("/dashboard/members?error=invalid", request.url));
    }

    if (status === "rejetee" && !motive) {
      return NextResponse.redirect(new URL("/dashboard/members?error=motive", request.url));
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) {
      return NextResponse.redirect(new URL("/dashboard/members?error=server", request.url));
    }

    if (!userData.user) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const { data: profile } = await supabase
      .schema("identity")
      .from("profiles")
      .select("id, organization_id")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();

    if (!profile) {
      return NextResponse.redirect(new URL("/dashboard/members?error=profile", request.url));
    }

    const { data: requestRow } = await supabase
      .schema("identity")
      .from("membership_requests")
      .select("id, organization_id, email, full_name, status")
      .eq("id", id)
      .maybeSingle();

    if (!requestRow) {
      return NextResponse.redirect(new URL("/dashboard/members?error=invalid", request.url));
    }

    const { data: organizerRole } = await supabase
      .schema("identity")
      .from("user_roles")
      .select("id")
      .eq("profile_id", profile.id)
      .eq("role_code", "ORG")
      .eq("scope_type", "organization")
      .eq("scope_id", profile.organization_id)
      .is("deleted_at", null)
      .lte("valid_from", new Date().toISOString().slice(0, 10))
      .or("valid_until.is.null,valid_until.gte." + new Date().toISOString().slice(0, 10))
      .maybeSingle();

    if (!organizerRole || requestRow.organization_id !== profile.organization_id) {
      return NextResponse.redirect(new URL("/dashboard/members?error=forbidden", request.url));
    }

    const allowedTransition =
      (requestRow.status === "soumise" && status === "en_verification") ||
      (requestRow.status === "en_verification" && (status === "approuvee" || status === "rejetee"));

    if (!allowedTransition) {
      return NextResponse.redirect(new URL("/dashboard/members?error=invalid", request.url));
    }

    const admin = status === "approuvee" ? createSupabaseAdminClient() : null;
    const update: Record<string, unknown> = {
      status,
      reviewer_profile_id: profile.id,
      reviewed_at: new Date().toISOString(),
    };

    if (status === "approuvee") {
      update.identity_verified = true;
      update.assigned_role = "MEM";
    }

    if (status === "rejetee") {
      update.reviewer_motive = motive;
    }

    const { data: updatedRequest, error } = await supabase
      .schema("identity")
      .from("membership_requests")
      .update(update)
      .eq("id", id)
      .eq("status", requestRow.status)
      .select("id")
      .maybeSingle();

    if (error || !updatedRequest) {
      return NextResponse.redirect(new URL("/dashboard/members?error=forbidden", request.url));
    }

    if (status === "approuvee") {
      if (!admin) {
        return NextResponse.redirect(new URL("/dashboard/members?error=server", request.url));
      }

      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !publishableKey) {
        return NextResponse.redirect(new URL("/dashboard/members?updated=1&warning=activation-email", request.url));
      }

      const publicClient = createClient(url, publishableKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { error: emailError } = await publicClient.auth.signInWithOtp({
        email: requestRow.email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: new URL("/auth/callback", request.url).toString(),
          data: { full_name: requestRow.full_name },
        },
      });

      if (emailError) {
        return NextResponse.redirect(new URL("/dashboard/members?updated=1&warning=activation-email", request.url));
      }

      const { error: trackingError } = await admin
        .schema("identity")
        .from("membership_requests")
        .update({ activation_email_sent: true })
        .eq("id", id);

      if (trackingError) {
        return NextResponse.redirect(new URL("/dashboard/members?updated=1&warning=activation-email", request.url));
      }
    }

    return NextResponse.redirect(new URL("/dashboard/members?updated=1", request.url));
  } catch {
    return NextResponse.redirect(new URL("/dashboard/members?error=server", request.url));
  }
}

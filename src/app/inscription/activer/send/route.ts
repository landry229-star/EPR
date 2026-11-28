import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  let email = "";

  try {
    const body = await request.json();
    email = String(body.email ?? "").trim().toLowerCase();
  } catch {
    return NextResponse.json({ message: "Adresse électronique invalide." }, { status: 400 });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) {
    return NextResponse.json({ message: "Adresse électronique invalide." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: requestRow, error: requestError } = await admin
      .schema("identity")
      .from("membership_requests")
      .select("id")
      .eq("email", email)
      .eq("status", "approuvee")
      .is("account_user_id", null)
      .limit(1)
      .maybeSingle();

    if (requestError) {
      return NextResponse.json({ message: "Activation temporairement indisponible." }, { status: 503 });
    }

    if (!requestRow) {
      return NextResponse.json({ message: "ok" }, { status: 200 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !publishableKey) {
      return NextResponse.json({ message: "Activation temporairement indisponible." }, { status: 503 });
    }

    const publicClient = createClient(url, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { error } = await publicClient.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: new URL("/auth/callback", request.url).toString(),
      },
    });

    if (error) {
      return NextResponse.json({ message: "Activation temporairement indisponible." }, { status: 503 });
    }

    const { error: trackingError } = await admin
      .schema("identity")
      .from("membership_requests")
      .update({ activation_email_sent: true })
      .eq("id", requestRow.id);

    if (trackingError) {
      return NextResponse.json({ message: "Activation temporairement indisponible." }, { status: 503 });
    }

    return NextResponse.json({ message: "ok" }, { status: 200 });
  } catch {
    return NextResponse.json({ message: "Activation temporairement indisponible." }, { status: 503 });
  }
}

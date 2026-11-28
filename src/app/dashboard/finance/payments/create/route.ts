import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function redirectTo(request: NextRequest, error?: string) {
  return NextResponse.redirect(
    new URL(`/dashboard/finance${error ? `?error=${error}` : ""}`, request.url),
    303,
  );
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const registrationId = String(form.get("registrationId") ?? "");
    const idempotencyKey = String(form.get("idempotencyKey") ?? "");
    const amountText = String(form.get("amountXof") ?? "");
    const amountMinor = Number(amountText);

    if (
      !uuidPattern.test(registrationId) ||
      !uuidPattern.test(idempotencyKey) ||
      !/^[1-9]\d*$/.test(amountText) ||
      !Number.isSafeInteger(amountMinor)
    ) {
      return redirectTo(request, "invalid");
    }

    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError) return redirectTo(request, "server");
    if (!userData.user) return NextResponse.redirect(new URL("/login", request.url), 303);

    const { error } = await supabase
      .schema("finance")
      .rpc("record_provisional_payment", {
        target_registration_id: registrationId,
        target_amount_minor: amountMinor,
        target_idempotency_key: idempotencyKey,
      });

    if (error) {
      if (error.code === "42501") return redirectTo(request, "forbidden");
      if (error.code === "23505") return redirectTo(request, "duplicate");
      if (error.code === "22023") return redirectTo(request, "invalid");
      return redirectTo(request, "server");
    }

    return NextResponse.redirect(new URL("/dashboard/finance?recorded=1", request.url), 303);
  } catch {
    return redirectTo(request, "server");
  }
}

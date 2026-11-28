import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const requestedNext = request.nextUrl.searchParams.get("next");
  const next =
    requestedNext?.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/dashboard";

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    return NextResponse.redirect(new URL("/login?error=configuration", request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=auth", request.url));
  }

  const response = NextResponse.redirect(new URL(next, request.url));
  const redirect = (path: string) => {
    response.headers.set("Location", new URL(path, request.url).toString());
    return response;
  };
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return redirect("/login?error=auth");
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const user = userData.user;
  const email = user?.email?.trim().toLowerCase();

  if (userError || !user || !email || !user.email_confirmed_at) {
    return redirect("/inscription/activer?error=confirmation");
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: profile, error: profileError } = await admin
      .schema("identity")
      .from("profiles")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (profileError) {
      return redirect("/inscription/activer?error=activation");
    }

    const { data: requests, error: requestError } = await admin
      .schema("identity")
      .from("membership_requests")
      .select("id, account_user_id, activated_at")
      .eq("email", email)
      .eq("status", "approuvee");

    if (requestError) {
      return redirect("/inscription/activer?error=activation");
    }

    if (!requests?.length) {
      return profile
        ? redirect(next)
        : redirect("/inscription/activer?error=not-approved");
    }

    const eligibleRequests = requests.filter(
      (membershipRequest) =>
        membershipRequest.account_user_id === null ||
        membershipRequest.account_user_id === user.id,
    );

    if (eligibleRequests.length !== 1) {
      return redirect("/inscription/activer?error=activation");
    }

    const membershipRequest = eligibleRequests[0];
    if (membershipRequest.account_user_id === user.id && membershipRequest.activated_at) {
      return redirect(next);
    }

    let updateQuery = admin
      .schema("identity")
      .from("membership_requests")
      .update({ account_user_id: user.id, activated_at: new Date().toISOString() })
      .eq("id", membershipRequest.id)
      .eq("status", "approuvee");

    updateQuery =
      membershipRequest.account_user_id === null
        ? updateQuery.is("account_user_id", null)
        : updateQuery.eq("account_user_id", user.id);

    const { data: linkedRequests, error: linkError } = await updateQuery.select("id");
    if (linkError) {
      return redirect("/inscription/activer?error=activation");
    }

    if (!linkedRequests?.length) {
      const { data: existingLink, error: existingLinkError } = await admin
        .schema("identity")
        .from("membership_requests")
        .select("id")
        .eq("id", membershipRequest.id)
        .eq("account_user_id", user.id)
        .maybeSingle();

      if (existingLinkError || !existingLink) {
        return redirect("/inscription/activer?error=activation");
      }
    }

    return redirect("/dashboard");
  } catch {
    return redirect("/inscription/activer?error=activation");
  }
}

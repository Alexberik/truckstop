import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({
        authenticated: false,
        authError: authError ? {
          code: authError.code || null,
          message: authError.message
        } : null
      }, {
        status: 401,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("is_owner")
      .eq("id", user.id)
      .maybeSingle();

    return NextResponse.json({
      authenticated: true,
      profileFound: Boolean(profile),
      ownerGranted: profile?.is_owner === true,
      profileError: profileError ? {
        code: profileError.code || null,
        message: profileError.message
      } : null
    }, {
      status: profileError ? 503 : 200,
      headers: { "Cache-Control": "no-store" }
    });
  } catch (error) {
    return NextResponse.json({
      authenticated: false,
      diagnosticError: error instanceof Error ? error.message : "Unexpected server error"
    }, {
      status: 500,
      headers: { "Cache-Control": "no-store" }
    });
  }
}

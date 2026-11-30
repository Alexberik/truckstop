import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: "truck-stop-admin",
    supabasePublicConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serverCredentialsConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
  }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const supabase = createAdminClient();

    const [{ data: events }, { data: signatures }, { data: links }] = await Promise.all([
      supabase
        .from("contract_status_events")
        .select("*")
        .eq("contract_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("contract_signatures")
        .select("*")
        .eq("contract_id", id)
        .order("signed_at_utc", { ascending: true }),
      supabase
        .from("signing_links")
        .select("id, recipient_email, expires_at, revoked_at, last_viewed_at, created_at")
        .eq("contract_id", id)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    return NextResponse.json({
      events: events ?? [],
      signatures: signatures ?? [],
      links: links ?? [],
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

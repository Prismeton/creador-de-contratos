import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { getConfiguredProviderName, isAIConfigured } from "@/lib/ai/providers";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({
      configured: isAIConfigured(),
      provider: getConfiguredProviderName(),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

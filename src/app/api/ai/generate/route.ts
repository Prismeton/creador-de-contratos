import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAIProvider, getConfiguredProviderName } from "@/lib/ai/providers";
import { aiTextToTipTapDocument } from "@/lib/ai/types";
import { buildClientVariables, buildCompanyVariables } from "@/lib/variables/engine";
import { DEFAULT_OPTIONAL_SECTIONS } from "@/types/database";

const generateSchema = z.object({
  contractType: z.string().min(1).max(200),
  parties: z.string().min(1).max(1000),
  object: z.string().min(1).max(2000),
  amount: z.string().max(300).default(""),
  paymentTerms: z.string().max(500).default(""),
  deadlines: z.string().max(500).default(""),
  country: z.string().max(10).default("MX"),
  language: z.string().max(10).default("es"),
  notes: z.string().max(2000).default(""),
  clientId: z.string().uuid().nullable().optional(),
  pageSize: z.enum(["A4", "LETTER"]).default("A4"),
  theme: z.enum(["corporate", "modern", "prismeton"]).default("corporate"),
});

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const provider = getAIProvider();

    if (!provider) {
      return NextResponse.json(
        {
          code: "AI_NOT_CONFIGURED",
          error: `No hay API key configurada para el proveedor "${getConfiguredProviderName()}". Configura la variable de entorno en el servidor o usa el modo manual / plantillas.`,
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();
    const { data: profile } = await supabase
      .from("company_profile")
      .select("*")
      .limit(1)
      .maybeSingle();

    let clientVars: Record<string, string> = {};
    if (input.clientId) {
      const { data: client } = await supabase
        .from("clients")
        .select("*")
        .eq("id", input.clientId)
        .maybeSingle();
      if (client) clientVars = buildClientVariables(client);
    }

    const systemPrompt =
      "Eres un abogado redactor de contratos comerciales. Redacta contratos claros, profesionales y estructurados. Usa formato Markdown simple: # para el título principal, ## para cada cláusula (sin numerarlas manualmente), y párrafos normales. No incluyas bloques de código ni explicaciones fuera del contrato.";

    const userPrompt = `Redacta un contrato completo en idioma "${input.language}" adaptado a la jurisdicción de "${input.country}".
Tipo de contrato: ${input.contractType}
Empresa emisora: ${profile?.legal_name || "Prismeton"}
Partes involucradas: ${input.parties}
Objeto del contrato: ${input.object}
Monto y moneda: ${input.amount || "Por definir"}
Forma de pago: ${input.paymentTerms || "Por definir"}
Plazos y entregables: ${input.deadlines || "Por definir"}
Notas adicionales: ${input.notes || "Ninguna"}

Incluye cláusulas de: Partes, Objeto, Monto y Forma de Pago, Plazos y Entregables, Confidencialidad, Propiedad Intelectual, Terminación y Jurisdicción.`;

    const aiText = await provider.complete(systemPrompt, userPrompt);
    const title = `${input.contractType}`;
    const doc = aiTextToTipTapDocument(aiText, title);

    const initialVars = {
      ...buildCompanyVariables(profile),
      ...clientVars,
    };

    const { data: contract, error } = await supabase
      .from("contracts")
      .insert({
        title,
        page_size: input.pageSize,
        theme: input.theme,
        country: input.country,
        language: input.language,
        client_id: input.clientId ?? null,
        optional_sections: DEFAULT_OPTIONAL_SECTIONS,
        content_json: doc,
        variables_values: initialVars,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await supabase.from("contract_status_events").insert({
      contract_id: contract.id,
      from_status: null,
      to_status: "draft",
      actor_type: "admin",
      note: `Borrador generado con IA (${provider.name})`,
    });

    return NextResponse.json({ contract }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const msg = err instanceof Error ? err.message : "Error al generar contrato con IA";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { getAIProvider, getConfiguredProviderName } from "@/lib/ai/providers";

const assistSchema = z.object({
  action: z.enum(["rewrite", "simplify", "translate", "suggest"]),
  text: z.string().min(1, "El texto es obligatorio").max(12000),
  targetLanguage: z.string().max(40).optional(),
  country: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const provider = getAIProvider();

    if (!provider) {
      return NextResponse.json(
        {
          code: "AI_NOT_CONFIGURED",
          error: `No hay API key configurada para el proveedor "${getConfiguredProviderName()}".`,
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = assistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { action, text, targetLanguage, country } = parsed.data;
    const systemPrompt =
      "Eres un asistente legal experto en redacción contractual. Responde únicamente con el texto solicitado, sin saludos ni comentarios extra.";

    let userPrompt = "";
    if (action === "rewrite") {
      userPrompt = `Reescribe y mejora la redacción jurídica de la siguiente cláusula manteniendo su sentido original:\n\n${text}`;
    } else if (action === "simplify") {
      userPrompt = `Simplifica el lenguaje de la siguiente cláusula para que sea clara y fácil de entender sin perder precisión legal:\n\n${text}`;
    } else if (action === "translate") {
      userPrompt = `Traduce fielmente el siguiente texto contractual al idioma "${
        targetLanguage || "en"
      }" manteniendo la terminología legal adecuada:\n\n${text}`;
    } else {
      userPrompt = `Analiza el siguiente contrato (jurisdicción: ${
        country || "MX"
      }) y sugiere 3 cláusulas importantes que podrían faltar, redactadas de forma breve y lista para insertar:\n\n${text}`;
    }

    const result = await provider.complete(systemPrompt, userPrompt);
    return NextResponse.json({ result: result.trim(), provider: provider.name });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const msg = err instanceof Error ? err.message : "Error en asistente IA";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

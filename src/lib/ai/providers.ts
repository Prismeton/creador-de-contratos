import type { AIProvider, AIProviderName } from "./types";

class AnthropicAdapter implements AIProvider {
  readonly name: AIProviderName = "anthropic";
  constructor(private apiKey: string, private model = "claude-3-5-sonnet-latest") {}

  async complete(systemPrompt: string, userPrompt: string): Promise<string> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${err}`);
    }

    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    return data.content?.find((c) => c.type === "text")?.text ?? "";
  }
}

class OpenAIAdapter implements AIProvider {
  readonly name: AIProviderName = "openai";
  constructor(private apiKey: string, private model = "gpt-4o-mini") {}

  async complete(systemPrompt: string, userPrompt: string): Promise<string> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.3,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${err}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content ?? "";
  }
}

class GeminiAdapter implements AIProvider {
  readonly name: AIProviderName = "gemini";
  constructor(
    private apiKey: string,
    private model = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash"
  ) {}

  async complete(systemPrompt: string, userPrompt: string): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${encodeURIComponent(
      this.apiKey
    )}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.3 },
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${err}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }
}

/**
 * Devuelve el nombre del proveedor configurado por AI_PROVIDER (por defecto anthropic).
 */
export function getConfiguredProviderName(): AIProviderName {
  const raw = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (raw === "openai" || raw === "gemini" || raw === "anthropic") {
    return raw;
  }
  return "anthropic";
}

/**
 * Verifica si existe una API key válida en el servidor para el proveedor activo.
 */
export function isAIConfigured(): boolean {
  const provider = getConfiguredProviderName();
  if (provider === "anthropic") return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  if (provider === "openai") return Boolean(process.env.OPENAI_API_KEY?.trim());
  if (provider === "gemini") return Boolean(process.env.GEMINI_API_KEY?.trim());
  return false;
}

/**
 * Instancia el adaptador de IA correspondiente según AI_PROVIDER.
 * Nunca se expone al frontend.
 */
export function getAIProvider(): AIProvider | null {
  const provider = getConfiguredProviderName();

  if (provider === "anthropic") {
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    return key ? new AnthropicAdapter(key) : null;
  }
  if (provider === "openai") {
    const key = process.env.OPENAI_API_KEY?.trim();
    return key ? new OpenAIAdapter(key) : null;
  }
  if (provider === "gemini") {
    const key = process.env.GEMINI_API_KEY?.trim();
    return key ? new GeminiAdapter(key) : null;
  }

  return null;
}

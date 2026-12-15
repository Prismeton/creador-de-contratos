import { describe, it, expect, afterEach } from "vitest";
import {
  getAIProvider,
  getConfiguredProviderName,
  isAIConfigured,
} from "@/lib/ai/providers";
import { aiTextToTipTapDocument } from "@/lib/ai/types";

describe("Capa de abstracción de IA (Fase 3)", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("selecciona el proveedor según AI_PROVIDER y detecta si hay API key", () => {
    process.env.AI_PROVIDER = "openai";
    delete process.env.OPENAI_API_KEY;
    expect(getConfiguredProviderName()).toBe("openai");
    expect(isAIConfigured()).toBe(false);
    expect(getAIProvider()).toBeNull();

    process.env.OPENAI_API_KEY = "sk-test-123";
    expect(isAIConfigured()).toBe(true);
    expect(getAIProvider()?.name).toBe("openai");

    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "gem-test-123";
    expect(getAIProvider()?.name).toBe("gemini");

    process.env.AI_PROVIDER = "anthropic";
    process.env.ANTHROPIC_API_KEY = "ant-test-123";
    expect(getAIProvider()?.name).toBe("anthropic");
  });

  it("convierte texto Markdown generado por IA en TipTapDocument válido", () => {
    const raw = `# CONTRATO DE SERVICIOS
## OBJETO
Prestación de servicios digitales.
- Entregable 1
- Entregable 2`;

    const doc = aiTextToTipTapDocument(raw, "Fallback");
    expect(doc.type).toBe("doc");
    expect(doc.content[0].type).toBe("heading");
    expect(doc.content[0].attrs?.level).toBe(1);
    expect(doc.content[1].type).toBe("heading");
    expect(doc.content[1].attrs?.level).toBe(2);
    expect(doc.content[2].type).toBe("paragraph");
    expect(doc.content[3].type).toBe("bulletList");
    expect(doc.content[3].content).toHaveLength(2);
  });
});

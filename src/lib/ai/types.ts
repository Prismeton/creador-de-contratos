import type { TipTapDocument, TipTapNode } from "@/types/database";
import { sanitizeTipTapDocument } from "@/lib/security/sanitize";

export type AIProviderName = "anthropic" | "openai" | "gemini";

export interface GenerateContractInput {
  contractType: string;
  parties: string;
  object: string;
  amount: string;
  paymentTerms: string;
  deadlines: string;
  country: string;
  language: string;
  notes: string;
  companyName?: string;
}

export type AIAssistAction = "rewrite" | "simplify" | "translate" | "suggest";

export interface AIAssistInput {
  action: AIAssistAction;
  text: string;
  targetLanguage?: string;
  country?: string;
}

export interface AIProvider {
  readonly name: AIProviderName;
  complete(systemPrompt: string, userPrompt: string): Promise<string>;
}

/**
 * Convierte texto plano o markdown básico devuelto por la IA en un TipTapDocument sanitizado.
 */
export function aiTextToTipTapDocument(rawText: string, fallbackTitle: string): TipTapDocument {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim());

  const nodes: TipTapNode[] = [];
  let hasH1 = false;

  for (const line of lines) {
    if (!line) continue;

    if (line.startsWith("# ")) {
      hasH1 = true;
      nodes.push({
        type: "heading",
        attrs: { level: 1, textAlign: "center" },
        content: [{ type: "text", text: line.slice(2).trim() }],
      });
    } else if (line.startsWith("## ")) {
      nodes.push({
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: line.slice(3).trim() }],
      });
    } else if (line.startsWith("### ")) {
      nodes.push({
        type: "heading",
        attrs: { level: 3 },
        content: [{ type: "text", text: line.slice(4).trim() }],
      });
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      const text = line.slice(2).trim();
      const last = nodes[nodes.length - 1];
      const item: TipTapNode = {
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      };
      if (last && last.type === "bulletList" && last.content) {
        last.content.push(item);
      } else {
        nodes.push({ type: "bulletList", content: [item] });
      }
    } else {
      nodes.push({
        type: "paragraph",
        content: [{ type: "text", text: line.replace(/\*\*/g, "") }],
      });
    }
  }

  if (!hasH1) {
    nodes.unshift({
      type: "heading",
      attrs: { level: 1, textAlign: "center" },
      content: [{ type: "text", text: fallbackTitle.toUpperCase() }],
    });
  }

  return sanitizeTipTapDocument({ type: "doc", content: nodes });
}

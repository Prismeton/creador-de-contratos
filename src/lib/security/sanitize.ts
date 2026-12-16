import type { TipTapDocument, TipTapNode } from "@/types/database";

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h1",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "blockquote",
  "hr",
  "span",
  "div",
]);

const ALLOWED_ATTR = new Set([
  "class",
  "style",
  "colspan",
  "rowspan",
  "data-type",
  "data-variable",
  "data-page-break",
  "data-clause-number",
]);

const ALLOWED_TIPTAP_NODES = new Set([
  "doc",
  "paragraph",
  "text",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "horizontalRule",
  "hardBreak",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "variable",
  "pageBreak",
]);

const ALLOWED_TIPTAP_MARKS = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "textStyle",
  "fontSize",
]);

/**
 * Sanitiza HTML en servidor/cliente sin depender de jsdom (compatible 100% con Vercel Serverless).
 * Elimina scripts, iframes, manejadores de eventos on* y atributos peligrosos.
 */
export function sanitizeHtml(dirty: string): string {
  // 1. Eliminar bloques peligrosos completos (<script>, <style>, <iframe>, <object>, <embed>)
  let clean = dirty
    .replace(/<(script|style|iframe|object|embed|form)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|form|input)[^>]*\/?>/gi, "");

  // 2. Filtrar etiquetas y atributos permitidos
  clean = clean.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return "";
    }
    if (full.startsWith("</")) {
      return `</${tag}>`;
    }

    const safeAttrs: string[] = [];
    const attrRegex = /([a-zA-Z0-9-:]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    let match: RegExpExecArray | null;
    while ((match = attrRegex.exec(rawAttrs)) !== null) {
      const attrName = match[1].toLowerCase();
      const attrVal = match[2] ?? match[3] ?? match[4] ?? "";
      if (
        !attrName.startsWith("on") &&
        ALLOWED_ATTR.has(attrName) &&
        !/javascript:|vbscript:|data:/i.test(attrVal)
      ) {
        safeAttrs.push(`${attrName}="${attrVal.replace(/"/g, "&quot;")}"`);
      }
    }

    const selfClose = full.endsWith("/>") ? " /" : "";
    return safeAttrs.length > 0
      ? `<${tag} ${safeAttrs.join(" ")}${selfClose}>`
      : `<${tag}${selfClose}>`;
  });

  return clean;
}

/**
 * Sanitiza recursivamente un nodo TipTap JSON asegurando que solo existan
 * nodos y marcas permitidos.
 */
export function sanitizeTipTapNode(node: TipTapNode): TipTapNode | null {
  if (!node || typeof node.type !== "string" || !ALLOWED_TIPTAP_NODES.has(node.type)) {
    return null;
  }

  const clean: TipTapNode = { type: node.type };

  if (typeof node.text === "string") {
    clean.text = node.text;
  }

  if (node.attrs && typeof node.attrs === "object") {
    const safeAttrs: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node.attrs)) {
      if (
        ["level", "textAlign", "colspan", "rowspan", "colwidth", "name", "label"].includes(k) &&
        (typeof v === "string" || typeof v === "number" || v === null || Array.isArray(v))
      ) {
        safeAttrs[k] = v;
      }
    }
    if (Object.keys(safeAttrs).length > 0) {
      clean.attrs = safeAttrs;
    }
  }

  if (Array.isArray(node.marks)) {
    const safeMarks = node.marks.filter(
      (m) => m && typeof m.type === "string" && ALLOWED_TIPTAP_MARKS.has(m.type)
    );
    if (safeMarks.length > 0) {
      clean.marks = safeMarks.map((m) => {
        if (
          m.type === "fontSize" &&
          m.attrs &&
          typeof m.attrs.size === "string" &&
          /^\d{1,3}(\.\d+)?px$/.test(m.attrs.size.trim())
        ) {
          return { type: m.type, attrs: { size: m.attrs.size.trim() } };
        }
        return { type: m.type };
      });
    }
  }

  if (Array.isArray(node.content)) {
    const children = node.content
      .map(sanitizeTipTapNode)
      .filter((c): c is TipTapNode => c !== null);
    if (children.length > 0) {
      clean.content = children;
    }
  }

  return clean;
}

/**
 * Sanitiza un documento completo de TipTap JSON.
 */
export function sanitizeTipTapDocument(doc: TipTapDocument): TipTapDocument {
  const sanitized = sanitizeTipTapNode(doc);
  if (!sanitized || sanitized.type !== "doc") {
    return { type: "doc", content: [{ type: "paragraph" }] };
  }
  return {
    type: "doc",
    content: sanitized.content ?? [{ type: "paragraph" }],
  };
}

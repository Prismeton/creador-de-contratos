import DOMPurify from "isomorphic-dompurify";
import type { TipTapDocument, TipTapNode } from "@/types/database";

const ALLOWED_TAGS = [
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
];

const ALLOWED_ATTR = [
  "class",
  "style",
  "colspan",
  "rowspan",
  "data-type",
  "data-variable",
  "data-page-break",
  "data-clause-number",
];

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
]);

/**
 * Sanitiza HTML para prevenir XSS antes de renderizar o exportar.
 */
export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "input"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover"],
  });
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
      clean.marks = safeMarks.map((m) => ({ type: m.type }));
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

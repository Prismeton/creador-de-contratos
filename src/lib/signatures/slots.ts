export type SignatureSlotBinding = "client" | "admin" | "custom";

export interface SignatureSlot {
  id: string;
  name: string;
  role: string;
  binding: SignatureSlotBinding;
}

export const SIGNATURE_SLOTS_VAR_KEY = "_signature_slots";

export function getDefaultSignatureSlots(
  variables: Record<string, string>,
  companyName: string
): SignatureSlot[] {
  return [
    {
      id: "client",
      name: variables.cliente_nombre || "El Cliente",
      role: "Firma del Cliente",
      binding: "client",
    },
    {
      id: "admin",
      name: variables.empresa_representante || companyName || "Prismeton",
      role: `Por ${companyName || "Prismeton"}`,
      binding: "admin",
    },
  ];
}

export function parseSignatureSlots(
  variables: Record<string, string> | undefined,
  companyName: string
): SignatureSlot[] {
  const vars = variables ?? {};
  const raw = vars[SIGNATURE_SLOTS_VAR_KEY];
  if (!raw) {
    return getDefaultSignatureSlots(vars, companyName);
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return getDefaultSignatureSlots(vars, companyName);
    }

    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item, idx) => {
        const binding: SignatureSlotBinding =
          item.binding === "client" || item.binding === "admin" ? item.binding : "custom";
        const fallbackName =
          binding === "client"
            ? vars.cliente_nombre || "El Cliente"
            : binding === "admin"
            ? vars.empresa_representante || companyName || "Prismeton"
            : `Firmante ${idx + 1}`;
        const rawName = typeof item.name === "string" ? item.name : fallbackName;
        const rawRole =
          typeof item.role === "string"
            ? item.role
            : binding === "client"
            ? "Firma del Cliente"
            : "Cargo / Representante";

        return {
          id: typeof item.id === "string" && item.id ? item.id : `sig-${idx + 1}`,
          name: rawName,
          role: rawRole,
          binding,
        };
      });
  } catch {
    return getDefaultSignatureSlots(vars, companyName);
  }
}

export function serializeSignatureSlots(slots: SignatureSlot[]): string {
  return JSON.stringify(slots);
}

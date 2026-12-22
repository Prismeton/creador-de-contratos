import type { InvoiceItem } from "@/types/database";

export interface InvoiceTotals {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calculateInvoiceTotals(
  items: InvoiceItem[],
  taxRate = 0,
  discountAmount = 0
): InvoiceTotals {
  const safeItems = Array.isArray(items) ? items : [];
  const subtotal = round2(
    safeItems.reduce((acc, item) => {
      const qty = Number.isFinite(Number(item.quantity)) ? Math.max(0, Number(item.quantity)) : 0;
      const price = Number.isFinite(Number(item.unit_price)) ? Math.max(0, Number(item.unit_price)) : 0;
      return acc + qty * price;
    }, 0)
  );
  const safeDiscount = round2(Math.max(0, Number.isFinite(Number(discountAmount)) ? Number(discountAmount) : 0));
  const taxableBase = Math.max(0, subtotal - safeDiscount);
  const safeTaxRate = Math.max(0, Number.isFinite(Number(taxRate)) ? Number(taxRate) : 0);
  const taxAmount = round2((taxableBase * safeTaxRate) / 100);
  const total = round2(taxableBase + taxAmount);

  return {
    subtotal,
    taxAmount,
    discountAmount: safeDiscount,
    total,
  };
}

export function formatMoney(amount: number, currency = "USD"): string {
  const value = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  try {
    return new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export const SUPPORTED_CURRENCIES = [
  { code: "USD", label: "USD ($)" },
  { code: "EUR", label: "EUR (€)" },
  { code: "MXN", label: "MXN ($)" },
  { code: "COP", label: "COP ($)" },
  { code: "ARS", label: "ARS ($)" },
  { code: "CLP", label: "CLP ($)" },
  { code: "PEN", label: "PEN (S/)" },
];

export const INVOICE_STATUS_LABELS: Record<
  "draft" | "sent" | "paid" | "overdue" | "cancelled",
  { label: string; cls: string }
> = {
  draft: {
    label: "Borrador",
    cls: "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
  },
  sent: {
    label: "Enviada",
    cls: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  },
  paid: {
    label: "Pagada",
    cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  overdue: {
    label: "Vencida",
    cls: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  },
  cancelled: {
    label: "Anulada",
    cls: "bg-neutral-200 text-neutral-600 line-through dark:bg-neutral-800 dark:text-neutral-400",
  },
};

export function generateNextInvoiceNumber(existingNumbers: string[]): string {
  const year = new Date().getFullYear();
  const prefix = `FAC-${year}-`;
  let maxSeq = 0;
  for (const num of existingNumbers) {
    if (typeof num === "string" && num.startsWith(prefix)) {
      const rest = num.slice(prefix.length);
      const parsed = parseInt(rest, 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

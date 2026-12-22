import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  calculateInvoiceTotals,
  generateNextInvoiceNumber,
} from "@/lib/invoices/calc";

const itemSchema = z.object({
  description: z.string().trim().min(1, "La descripción es obligatoria").max(300),
  quantity: z.coerce.number().min(0.01, "Cantidad inválida"),
  unit_price: z.coerce.number().min(0, "Precio inválido"),
});

const createInvoiceSchema = z.object({
  invoice_number: z.string().trim().max(60).optional(),
  status: z.enum(["draft", "sent", "paid", "overdue", "cancelled"]).default("draft"),
  client_id: z.string().uuid().nullable().optional(),
  client_name: z.string().max(200).default(""),
  client_company: z.string().max(200).default(""),
  client_email: z.string().max(200).default(""),
  client_tax_id: z.string().max(100).default(""),
  client_address: z.string().max(400).default(""),
  currency: z.string().max(10).default("USD"),
  issue_date: z.string().min(8).max(20).optional(),
  due_date: z.string().max(20).nullable().optional(),
  items: z.array(itemSchema).min(1, "Agrega al menos un concepto"),
  tax_rate: z.coerce.number().min(0).max(100).default(0),
  discount_amount: z.coerce.number().min(0).default(0),
  notes: z.string().max(2000).default(""),
  payment_details: z.string().max(2000).default(""),
});

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";

    let query = supabase
      .from("invoices")
      .select("*")
      .order("created_at", { ascending: false });

    if (status) {
      query = query.eq("status", status);
    }
    if (q) {
      query = query.or(
        `invoice_number.ilike.%${q}%,client_name.ilike.%${q}%,client_company.ilike.%${q}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const invoices = data ?? [];
    const nextNumber = generateNextInvoiceNumber(
      invoices.map((i) => i.invoice_number)
    );

    return NextResponse.json({ invoices, nextNumber });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json().catch(() => ({}));
    const parsed = createInvoiceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Datos inválidos",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    let invoiceNumber = parsed.data.invoice_number?.trim() || "";
    if (!invoiceNumber) {
      const { data: existingNums } = await supabase
        .from("invoices")
        .select("invoice_number");
      invoiceNumber = generateNextInvoiceNumber(
        (existingNums ?? []).map((r) => r.invoice_number)
      );
    }

    const totals = calculateInvoiceTotals(
      parsed.data.items,
      parsed.data.tax_rate,
      parsed.data.discount_amount
    );

    const issueDate =
      parsed.data.issue_date || new Date().toISOString().slice(0, 10);

    const { data: invoice, error } = await supabase
      .from("invoices")
      .insert({
        invoice_number: invoiceNumber,
        status: parsed.data.status,
        client_id: parsed.data.client_id ?? null,
        client_name: parsed.data.client_name.trim(),
        client_company: parsed.data.client_company.trim(),
        client_email: parsed.data.client_email.trim(),
        client_tax_id: parsed.data.client_tax_id.trim(),
        client_address: parsed.data.client_address.trim(),
        currency: parsed.data.currency || "USD",
        issue_date: issueDate,
        due_date: parsed.data.due_date || null,
        items: parsed.data.items,
        subtotal: totals.subtotal,
        tax_rate: parsed.data.tax_rate,
        tax_amount: totals.taxAmount,
        discount_amount: totals.discountAmount,
        total: totals.total,
        notes: parsed.data.notes.trim(),
        payment_details: parsed.data.payment_details.trim(),
        paid_at: parsed.data.status === "paid" ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: `El número de factura "${invoiceNumber}" ya existe.` },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

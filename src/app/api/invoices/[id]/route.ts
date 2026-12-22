import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireAdminWithPassword } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateInvoiceTotals } from "@/lib/invoices/calc";

const itemSchema = z.object({
  description: z.string().trim().min(1).max(300),
  quantity: z.coerce.number().min(0.01),
  unit_price: z.coerce.number().min(0),
});

const updateInvoiceSchema = z.object({
  invoice_number: z.string().trim().min(1).max(60).optional(),
  status: z.enum(["draft", "sent", "paid", "overdue", "cancelled"]).optional(),
  client_id: z.string().uuid().nullable().optional(),
  client_name: z.string().max(200).optional(),
  client_company: z.string().max(200).optional(),
  client_email: z.string().max(200).optional(),
  client_tax_id: z.string().max(100).optional(),
  client_address: z.string().max(400).optional(),
  currency: z.string().max(10).optional(),
  issue_date: z.string().min(8).max(20).optional(),
  due_date: z.string().max(20).nullable().optional(),
  items: z.array(itemSchema).min(1).optional(),
  tax_rate: z.coerce.number().min(0).max(100).optional(),
  discount_amount: z.coerce.number().min(0).optional(),
  notes: z.string().max(2000).optional(),
  payment_details: z.string().max(2000).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const supabase = createAdminClient();

    const { data: invoice, error } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!invoice) {
      return NextResponse.json({ error: "Factura no encontrada" }, { status: 404 });
    }

    const { data: profile } = await supabase
      .from("company_profile")
      .select("*")
      .limit(1)
      .maybeSingle();

    return NextResponse.json({ invoice, profile });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = updateInvoiceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Factura no encontrada" }, { status: 404 });
    }

    const nextItems = parsed.data.items ?? existing.items;
    const nextTaxRate = parsed.data.tax_rate ?? existing.tax_rate;
    const nextDiscount = parsed.data.discount_amount ?? existing.discount_amount;
    const totals = calculateInvoiceTotals(nextItems, nextTaxRate, nextDiscount);

    const updates: Record<string, unknown> = {
      ...parsed.data,
      subtotal: totals.subtotal,
      tax_amount: totals.taxAmount,
      discount_amount: totals.discountAmount,
      total: totals.total,
    };

    if (parsed.data.status === "paid" && !existing.paid_at) {
      updates.paid_at = new Date().toISOString();
    } else if (parsed.data.status && parsed.data.status !== "paid") {
      updates.paid_at = null;
    }

    const { data: invoice, error } = await supabase
      .from("invoices")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Ese número de factura ya existe." },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ invoice });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const pwCheck = await requireAdminWithPassword(request);
    if (!pwCheck.ok) {
      return NextResponse.json({ error: pwCheck.error }, { status: pwCheck.status });
    }
    const { id } = await context.params;
    const supabase = createAdminClient();

    const { error } = await supabase.from("invoices").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

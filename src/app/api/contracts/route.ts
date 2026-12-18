import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeTipTapDocument } from "@/lib/security/sanitize";
import { buildClientVariables, buildCompanyVariables } from "@/lib/variables/engine";
import {
  DOC_AUDIENCE_VAR_KEY,
  DOC_SIGNATURE_MODE_VAR_KEY,
} from "@/lib/documents/folders";
import {
  SIGNATURE_SLOTS_VAR_KEY,
  serializeSignatureSlots,
} from "@/lib/signatures/slots";
import { DEFAULT_OPTIONAL_SECTIONS, type TipTapDocument } from "@/types/database";

const BLANK_DOCUMENT_CONTENT: TipTapDocument = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const createContractSchema = z.object({
  title: z.string().min(1).max(250).default("Documento sin título"),
  page_size: z.enum(["A4", "LETTER"]).default("A4"),
  theme: z.enum(["corporate", "modern", "prismeton"]).default("corporate"),
  country: z.string().max(10).default("MX"),
  language: z.string().max(10).default("es"),
  template_id: z.string().uuid().nullable().optional(),
  client_id: z.string().uuid().nullable().optional(),
  folder_id: z.string().uuid().nullable().optional(),
  audience: z.enum(["client", "employee"]).default("client"),
  signature_mode: z.enum(["multi", "solo"]).default("multi"),
  employee_name: z.string().max(200).optional(),
  employee_role: z.string().max(200).optional(),
  employee_id: z.string().max(100).optional(),
});

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);

    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const clientId = searchParams.get("clientId")?.trim() || "";
    const includeArchived = searchParams.get("includeArchived") === "true";
    const fromDate = searchParams.get("fromDate")?.trim() || "";
    const toDate = searchParams.get("toDate")?.trim() || "";

    let query = supabase
      .from("contracts")
      .select(
        "id, title, status, is_archived, client_id, folder_id, theme, page_size, current_version, is_locked, variables_values, updated_at, created_at, client:clients(id, name, company_name), signing_links(expires_at, revoked_at)"
      )
      .order("updated_at", { ascending: false });

    if (!includeArchived) {
      query = query.eq("is_archived", false);
    }
    if (status) {
      query = query.eq("status", status);
    }
    if (clientId) {
      query = query.eq("client_id", clientId);
    }
    if (q) {
      query = query.ilike("title", `%${q}%`);
    }
    if (fromDate) {
      query = query.gte("created_at", `${fromDate}T00:00:00Z`);
    }
    if (toDate) {
      query = query.lte("created_at", `${toDate}T23:59:59Z`);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ contracts: data ?? [] });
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
    const parsed = createContractSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: profile } = await supabase
      .from("company_profile")
      .select("*")
      .limit(1)
      .maybeSingle();

    let initialContent: TipTapDocument = BLANK_DOCUMENT_CONTENT;
    let initialSections = DEFAULT_OPTIONAL_SECTIONS;

    if (parsed.data.template_id) {
      const { data: tpl } = await supabase
        .from("templates")
        .select("*")
        .eq("id", parsed.data.template_id)
        .maybeSingle();
      if (tpl) {
        initialContent = tpl.content_json as TipTapDocument;
        initialSections = { ...DEFAULT_OPTIONAL_SECTIONS, ...(tpl.optional_sections ?? {}) };
      }
    }

    let clientVars: Record<string, string> = {};
    if (parsed.data.client_id) {
      const { data: client } = await supabase
        .from("clients")
        .select("*")
        .eq("id", parsed.data.client_id)
        .maybeSingle();
      if (client) {
        clientVars = buildClientVariables(client);
      }
    }

    const initialVars: Record<string, string> = {
      ...buildCompanyVariables(profile),
      ...clientVars,
      [DOC_AUDIENCE_VAR_KEY]: parsed.data.audience,
      [DOC_SIGNATURE_MODE_VAR_KEY]: parsed.data.signature_mode,
    };
    if (parsed.data.signature_mode === "solo") {
      const companyName = profile?.legal_name || "Prismeton";
      initialVars[SIGNATURE_SLOTS_VAR_KEY] = serializeSignatureSlots([
        {
          id: "admin",
          name: profile?.representative_name || companyName,
          role: `Por ${companyName}`,
          binding: "admin",
        },
      ]);
    }
    if (parsed.data.audience === "employee") {
      if (parsed.data.employee_name?.trim()) {
        initialVars.empleado_nombre = parsed.data.employee_name.trim();
      }
      if (parsed.data.employee_role?.trim()) {
        initialVars.empleado_cargo = parsed.data.employee_role.trim();
      }
      if (parsed.data.employee_id?.trim()) {
        initialVars.empleado_documento = parsed.data.employee_id.trim();
      }
    }
    const cleanContent = sanitizeTipTapDocument(initialContent);

    const { data: contract, error } = await supabase
      .from("contracts")
      .insert({
        title: parsed.data.title,
        page_size: parsed.data.page_size,
        theme: parsed.data.theme,
        country: parsed.data.country,
        language: parsed.data.language,
        template_id: parsed.data.template_id ?? null,
        client_id: parsed.data.client_id ?? null,
        folder_id: parsed.data.folder_id ?? null,
        optional_sections: initialSections,
        content_json: cleanContent,
        variables_values: initialVars,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await supabase.from("contract_status_events").insert({
      contract_id: contract.id,
      from_status: null,
      to_status: "draft",
      actor_type: "admin",
      note: "Borrador creado",
    });

    return NextResponse.json({ contract }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

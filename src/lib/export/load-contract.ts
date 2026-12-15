import { createAdminClient } from "@/lib/supabase/admin";
import type { CompanyProfile, Contract, ContractSignature } from "@/types/database";
import type { SignatureWithBuffer } from "@/lib/export/pdf";

export async function loadContractForExport(contractId: string): Promise<{
  contract: Contract;
  profile: CompanyProfile | null;
  logoBuffer: Buffer | null;
  signatures: SignatureWithBuffer[];
} | null> {
  const supabase = createAdminClient();

  const { data: contract, error } = await supabase
    .from("contracts")
    .select("*")
    .eq("id", contractId)
    .maybeSingle();

  if (error || !contract) return null;

  const { data: profile } = await supabase
    .from("company_profile")
    .select("*")
    .limit(1)
    .maybeSingle();

  let logoBuffer: Buffer | null = null;
  if (profile?.logo_path) {
    const { data: fileData } = await supabase.storage
      .from("company-assets")
      .download(profile.logo_path);
    if (fileData) {
      logoBuffer = Buffer.from(await fileData.arrayBuffer());
    }
  }

  const { data: sigRows } = await supabase
    .from("contract_signatures")
    .select("*")
    .eq("contract_id", contractId)
    .order("signed_at_utc", { ascending: true });

  const signatures: SignatureWithBuffer[] = [];
  for (const row of (sigRows ?? []) as ContractSignature[]) {
    let imageBuffer: Buffer | null = null;
    if (row.signature_image_path) {
      const { data: sigFile } = await supabase.storage
        .from("signatures")
        .download(row.signature_image_path);
      if (sigFile) {
        imageBuffer = Buffer.from(await sigFile.arrayBuffer());
      }
    }
    signatures.push({ ...row, imageBuffer });
  }

  return {
    contract: contract as Contract,
    profile: (profile as CompanyProfile) ?? null,
    logoBuffer,
    signatures,
  };
}

export function safeFilename(title: string, ext: "pdf" | "docx"): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return `${slug || "contrato"}.${ext}`;
}

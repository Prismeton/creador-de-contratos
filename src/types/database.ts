export type ContractStatus =
  | "draft"
  | "sent"
  | "viewed"
  | "client_signed"
  | "signed"
  | "rejected"
  | "expired"
  | "cancelled";

export type ContractTheme = "corporate" | "modern" | "prismeton";
export type PageSize = "A4" | "LETTER";
export type ActorType = "admin" | "client" | "system";
export type SignerRole = "client" | "admin";
export type SignatureType = "drawn" | "typed" | "uploaded";

export interface BrandSettings {
  primaryColor: string;
  accentColor: string;
  fontFamily: string;
}

export interface DocumentFolder {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface CompanyProfile {
  id: string;
  legal_name: string;
  representative_name: string;
  tax_id: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  payment_details: string;
  logo_path: string | null;
  default_signature_path: string | null;
  brand_settings: BrandSettings;
  default_expiration_days: number;
  default_reminder_days: number;
  updated_at: string;
}

export interface OptionalSections {
  cover_page?: boolean;
  title: boolean;
  parties: boolean;
  object: boolean;
  payment: boolean;
  deliverables: boolean;
  confidentiality: boolean;
  intellectual_property: boolean;
  termination: boolean;
  jurisdiction: boolean;
  date: boolean;
  signatures: boolean;
}

export const DEFAULT_OPTIONAL_SECTIONS: OptionalSections = {
  cover_page: false,
  title: true,
  parties: true,
  object: true,
  payment: true,
  deliverables: true,
  confidentiality: true,
  intellectual_property: true,
  termination: true,
  jurisdiction: true,
  date: true,
  signatures: true,
};

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
}

export interface TipTapDocument {
  type: "doc";
  content: TipTapNode[];
}

export interface Contract {
  id: string;
  title: string;
  status: ContractStatus;
  is_archived: boolean;
  client_id: string | null;
  template_id: string | null;
  folder_id: string | null;
  theme: ContractTheme;
  page_size: PageSize;
  country: string;
  language: string;
  include_legal_notice: boolean;
  optional_sections: OptionalSections;
  content_json: TipTapDocument;
  variables_values: Record<string, string>;
  current_version: number;
  is_locked: boolean;
  document_hash: string | null;
  signed_pdf_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  name: string;
  company_name: string;
  email: string;
  phone: string;
  address: string;
  tax_id: string;
  custom_variables: Record<string, string>;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  country: string;
  language: string;
  content_json: TipTapDocument;
  optional_sections: OptionalSections;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export interface ContractSignature {
  id: string;
  contract_id: string;
  signing_link_id: string | null;
  signer_role: SignerRole;
  signer_name: string;
  signer_email: string;
  signature_type: SignatureType;
  signature_image_path: string;
  typed_font: string | null;
  consent_accepted: boolean;
  consent_text: string;
  document_hash_sha256: string;
  ip_address: string;
  user_agent: string;
  device_info: string;
  signer_timezone: string;
  signed_at_utc: string;
}

export const LEGAL_NOTICE_TEXT =
  "Este documento fue generado con una herramienta automatizada y no sustituye la asesoría de un abogado.";

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "cancelled";

export interface InvoiceItem {
  description: string;
  quantity: number;
  unit_price: number;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  status: InvoiceStatus;
  client_id: string | null;
  client_name: string;
  client_company: string;
  client_email: string;
  client_tax_id: string;
  client_address: string;
  currency: string;
  issue_date: string;
  due_date: string | null;
  items: InvoiceItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  discount_amount: number;
  total: number;
  notes: string;
  payment_details: string;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

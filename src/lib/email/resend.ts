export interface EmailAttachment {
  filename: string;
  content: Buffer;
}

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
}

export interface SendEmailResult {
  sent: boolean;
  id?: string;
  reason?: string;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

/**
 * Envía un correo usando la API REST de Resend (solo servidor).
 * Si RESEND_API_KEY no está configurada, no lanza excepción para permitir
 * que el administrador copie el enlace manualmente.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "Prismeton Contratos <onboarding@resend.dev>";

  if (!apiKey) {
    return { sent: false, reason: "EMAIL_NOT_CONFIGURED" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(input.to) ? input.to : [input.to],
      subject: input.subject,
      html: input.html,
      attachments: input.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content.toString("base64"),
      })),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { sent: false, reason: `RESEND_ERROR_${res.status}: ${errText}` };
  }

  const data = (await res.json()) as { id?: string };
  return { sent: true, id: data.id };
}

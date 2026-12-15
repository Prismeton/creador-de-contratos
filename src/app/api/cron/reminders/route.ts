import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/resend";

export interface ReminderEvaluation {
  action: "expire" | "remind_client" | "none";
  alertAdminExpiring: boolean;
}

/**
 * Evalúa si un enlace de firma debe marcarse expirado, enviar recordatorio
 * al cliente o alertar al administrador por expiración próxima (< 48h).
 */
export function evaluateSigningLinkReminder(params: {
  now: Date;
  expiresAt: string;
  createdAt: string;
  lastReminderAt: string | null;
  reminderCount: number;
  reminderIntervalDays: number;
}): ReminderEvaluation {
  const nowMs = params.now.getTime();
  const expMs = new Date(params.expiresAt).getTime();

  if (expMs <= nowMs) {
    return { action: "expire", alertAdminExpiring: false };
  }

  const hoursUntilExpire = (expMs - nowMs) / (1000 * 60 * 60);
  const alertAdminExpiring = hoursUntilExpire <= 48;

  const refDate = params.lastReminderAt ?? params.createdAt;
  const daysSinceRef = (nowMs - new Date(refDate).getTime()) / (1000 * 60 * 60 * 24);

  if (params.reminderCount < 3 && daysSinceRef >= params.reminderIntervalDays) {
    return { action: "remind_client", alertAdminExpiring };
  }

  return { action: "none", alertAdminExpiring };
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
  }

  try {
    const supabase = createAdminClient();
    const now = new Date();

    const { data: profile } = await supabase
      .from("company_profile")
      .select("legal_name, email, default_reminder_days")
      .limit(1)
      .maybeSingle();

    const reminderDays = profile?.default_reminder_days ?? 3;
    const companyName = profile?.legal_name || "Prismeton";
    const adminEmail = process.env.ADMIN_EMAIL?.trim() || profile?.email?.trim();
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";

    const { data: links } = await supabase
      .from("signing_links")
      .select("*, contract:contracts(id, title, status)")
      .is("revoked_at", null);

    let expiredCount = 0;
    let remindedCount = 0;
    let alertsCount = 0;

    for (const link of links ?? []) {
      const contract = link.contract as { id: string; title: string; status: string } | null;
      if (!contract || !["sent", "viewed"].includes(contract.status)) {
        continue;
      }

      const evaluation = evaluateSigningLinkReminder({
        now,
        expiresAt: link.expires_at,
        createdAt: link.created_at,
        lastReminderAt: link.last_reminder_at,
        reminderCount: link.reminder_count ?? 0,
        reminderIntervalDays: reminderDays,
      });

      if (evaluation.action === "expire") {
        await supabase
          .from("contracts")
          .update({ status: "expired" })
          .eq("id", contract.id);

        await supabase.from("contract_status_events").insert({
          contract_id: contract.id,
          from_status: contract.status,
          to_status: "expired",
          actor_type: "system",
          note: "Enlace expirado automáticamente",
        });
        expiredCount += 1;
        continue;
      }

      if (evaluation.action === "remind_client") {
        const res = await sendEmail({
          to: link.recipient_email,
          subject: `Recordatorio de firma pendiente: ${contract.title}`,
          html: `
            <div style="font-family: sans-serif; color: #1e293b;">
              <h2>Recordatorio de firma pendiente</h2>
              <p>Tienes pendiente la revisión y firma del contrato <strong>${contract.title}</strong> enviado por <strong>${companyName}</strong>.</p>
              <p>Por favor utiliza el enlace único que recibiste en el correo de invitación original (vence el ${new Date(
                link.expires_at
              ).toLocaleDateString("es-ES")}). Si necesitas un nuevo enlace, responde a este correo.</p>
            </div>
          `,
        });

        if (res.sent) {
          await supabase
            .from("signing_links")
            .update({
              reminder_count: (link.reminder_count ?? 0) + 1,
              last_reminder_at: now.toISOString(),
            })
            .eq("id", link.id);
          remindedCount += 1;
        }
      }

      if (evaluation.alertAdminExpiring && adminEmail) {
        await sendEmail({
          to: adminEmail,
          subject: `Alerta: enlace próximo a expirar (${contract.title})`,
          html: `
            <div style="font-family: sans-serif; color: #1e293b;">
              <h2>Enlace próximo a expirar</h2>
              <p>El enlace de firma para <strong>${contract.title}</strong> (${link.recipient_email}) expirará en menos de 48 horas.</p>
              <p><a href="${appUrl}/contracts/${contract.id}">Abrir contrato en el panel</a></p>
            </div>
          `,
        });
        alertsCount += 1;
      }
    }

    return NextResponse.json({
      ok: true,
      expiredCount,
      remindedCount,
      alertsCount,
    });
  } catch {
    return NextResponse.json({ error: "Error en cron de recordatorios" }, { status: 500 });
  }
}

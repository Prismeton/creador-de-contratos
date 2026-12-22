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

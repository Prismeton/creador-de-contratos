import { describe, it, expect } from "vitest";
import { evaluateSigningLinkReminder } from "@/app/api/cron/reminders/route";
import { computeContractHash } from "@/lib/security/hash";
import { DEFAULT_OPTIONAL_SECTIONS, type TipTapDocument } from "@/types/database";

describe("Recordatorios y alertas de expiración (Fase 5)", () => {
  it("marca como expirado cuando expires_at <= now", () => {
    const res = evaluateSigningLinkReminder({
      now: new Date("2026-06-10T12:00:00Z"),
      expiresAt: "2026-06-10T10:00:00Z",
      createdAt: "2026-06-01T10:00:00Z",
      lastReminderAt: null,
      reminderCount: 0,
      reminderIntervalDays: 3,
    });
    expect(res).toEqual({ action: "expire", alertAdminExpiring: false });
  });

  it("envía recordatorio y alerta de expiración cuando faltan <= 48h", () => {
    const res = evaluateSigningLinkReminder({
      now: new Date("2026-06-09T12:00:00Z"),
      expiresAt: "2026-06-10T12:00:00Z", // 24h restantes
      createdAt: "2026-06-05T12:00:00Z", // hace 4 días
      lastReminderAt: null,
      reminderCount: 0,
      reminderIntervalDays: 3,
    });
    expect(res).toEqual({ action: "remind_client", alertAdminExpiring: true });
  });

  it("no envía más de 3 recordatorios", () => {
    const res = evaluateSigningLinkReminder({
      now: new Date("2026-06-09T12:00:00Z"),
      expiresAt: "2026-06-20T12:00:00Z",
      createdAt: "2026-06-01T12:00:00Z",
      lastReminderAt: "2026-06-05T12:00:00Z",
      reminderCount: 3,
      reminderIntervalDays: 3,
    });
    expect(res).toEqual({ action: "none", alertAdminExpiring: false });
  });

  it("detecta alteración posterior mediante el hash SHA-256 del documento", () => {
    const doc: TipTapDocument = {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Monto: $1,000" }] }],
    };
    const originalHash = computeContractHash({
      title: "Contrato Original",
      content_json: doc,
      variables_values: { monto_total: "1000" },
      optional_sections: DEFAULT_OPTIONAL_SECTIONS,
    });

    const tamperedHash = computeContractHash({
      title: "Contrato Original",
      content_json: doc,
      variables_values: { monto_total: "9000" },
      optional_sections: DEFAULT_OPTIONAL_SECTIONS,
    });

    expect(originalHash).not.toBe(tamperedHash);
  });
});

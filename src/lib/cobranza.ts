import { addDays, formatMxDate, mexicoTodayIso, parseIsoDate, toIsoDate } from "@/lib/dates";
import { refreshOverdueLoans } from "@/lib/loan-service";
import { formatMxn, toNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { friendlyReminder, sendWhatsAppText, whatsappApiConfigured } from "@/lib/whatsapp";

const OPEN_INSTALLMENTS = ["PENDIENTE", "PARCIAL", "VENCIDO"] as const;

export function remainingInstallment(amount: { toString(): string }, paidAmount: { toString(): string }) {
  return Math.max(0, toNumber(amount) - toNumber(paidAmount));
}

export async function loadCobranzaBoard() {
  await refreshOverdueLoans();
  const today = mexicoTodayIso();
  const tomorrow = addDays(today, 1);
  const [dueTomorrow, dueToday, overdue, cobro] = await Promise.all([
    prisma.installment.findMany({
      where: {
        dueDate: parseIsoDate(tomorrow),
        status: { in: [...OPEN_INSTALLMENTS] },
        loan: { status: { in: ["ACTIVO", "VENCIDO"] } },
      },
      include: { loan: { include: { client: true } } },
      orderBy: { loan: { clientCurp: "asc" } },
    }),
    prisma.installment.findMany({
      where: {
        dueDate: parseIsoDate(today),
        status: { in: ["PENDIENTE", "PARCIAL"] },
        loan: { status: { in: ["ACTIVO", "VENCIDO"] } },
      },
      include: { loan: { include: { client: true } } },
      orderBy: { loan: { clientCurp: "asc" } },
    }),
    prisma.installment.findMany({
      where: {
        status: "VENCIDO",
        loan: { status: { in: ["ACTIVO", "VENCIDO"] } },
      },
      include: { loan: { include: { client: true } } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.bankAccount.findFirst({ where: { kind: "COBRO", active: true } }),
  ]);

  return {
    today,
    tomorrow,
    dueTomorrow,
    dueToday,
    overdue,
    accountHint: cobro ? `${cobro.bankName} CLABE ${cobro.clabe}` : undefined,
    autoSendReady: whatsappApiConfigured(),
  };
}

export function reminderForInstallment(
  item: {
    amount: { toString(): string };
    paidAmount: { toString(): string };
    dueDate: Date;
    loan: { client: { nombre: string } };
  },
  accountHint?: string,
) {
  return friendlyReminder({
    name: item.loan.client.nombre,
    amount: formatMxn(remainingInstallment(item.amount, item.paidAmount)),
    dueDate: formatMxDate(toIsoDate(item.dueDate)),
    accountHint,
  });
}

export async function sendDayBeforeReminders() {
  const board = await loadCobranzaBoard();
  const pending = board.dueTomorrow.filter((item) => !item.reminderSentAt);
  if (!whatsappApiConfigured()) {
    return {
      ok: false,
      reason: "WHATSAPP_API_MISSING",
      pending: pending.length,
      sent: 0,
    };
  }

  let sent = 0;
  const errors: string[] = [];
  for (const item of pending) {
    try {
      await sendWhatsAppText(item.loan.client.phone, reminderForInstallment(item, board.accountHint));
      await prisma.installment.update({
        where: { id: item.id },
        data: { reminderSentAt: new Date() },
      });
      await prisma.collectionNote.create({
        data: {
          loanId: item.loanId,
          channel: "whatsapp",
          message: `Aviso automático un día antes del vencimiento ${formatMxDate(toIsoDate(item.dueDate))}`,
        },
      });
      sent += 1;
    } catch (error) {
      errors.push(item.id);
      console.error("No se pudo enviar el aviso de cobranza", item.id, error);
    }
  }

  return { ok: errors.length === 0, pending: pending.length, sent, failed: errors.length };
}

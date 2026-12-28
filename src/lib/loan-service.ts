import { prisma } from "@/lib/prisma";
import { mexicoTodayIso, parseIsoDate, toIsoDate } from "@/lib/dates";
import { formatLoanRef } from "@/lib/loan-number";
import { toNumber } from "@/lib/money";
import {
  OPEN_LOAN_STATUSES,
  canRequestLoan,
  penaltyAmount,
  defaultInstallmentDays,
  quoteLoan,
} from "@/lib/loan-rules";
import { writeAudit } from "@/lib/audit";

export async function refreshOverdueLoans() {
  const today = parseIsoDate(mexicoTodayIso());
  const overdue = await prisma.installment.findMany({
    where: {
      dueDate: { lt: today },
      status: { in: ["PENDIENTE", "PARCIAL", "VENCIDO"] },
      loan: { status: { in: ["ACTIVO", "VENCIDO"] } },
    },
    include: { loan: { include: { penalty: true } } },
  });

  for (const installment of overdue) {
    if (toNumber(installment.paidAmount) >= toNumber(installment.amount)) continue;
    await prisma.installment.update({
      where: { id: installment.id },
      data: { status: "VENCIDO" },
    });
    await prisma.loan.update({
      where: { id: installment.loanId },
      data: { status: "VENCIDO" },
    });
    if (!installment.loan.penalty) {
      await prisma.penalty.create({
        data: {
          loanId: installment.loanId,
          amount: penaltyAmount(toNumber(installment.loan.principal)),
        },
      });
    }
  }
}

export async function openPrincipalFor(curp: string) {
  const loans = await prisma.loan.findMany({
    where: { clientCurp: curp, status: { in: [...OPEN_LOAN_STATUSES] } },
  });
  return loans.reduce((sum, loan) => sum + toNumber(loan.principal), 0);
}

export async function hasOverdueInstallment(curp: string) {
  await refreshOverdueLoans();
  const today = parseIsoDate(mexicoTodayIso());
  const overdue = await prisma.installment.findFirst({
    where: {
      dueDate: { lt: today },
      status: { in: ["PENDIENTE", "PARCIAL", "VENCIDO"] },
      loan: { clientCurp: curp, status: { in: ["ACTIVO", "VENCIDO"] } },
    },
  });
  return Boolean(overdue);
}

export async function requestLoan(params: {
  curp: string;
  principal: number;
  installmentCount: number;
  termDays: number;
  installmentDays: number[];
  userId: string;
}) {
  const client = await prisma.client.findUnique({ where: { curp: params.curp } });
  if (!client || client.status !== "APROBADO") {
    throw new Error("Tu registro debe estar aprobado para pedir un préstamo.");
  }
  if (!client.clabe) {
    throw new Error("Captura la CLABE donde se depositará el préstamo.");
  }

  const overdue = await hasOverdueInstallment(params.curp);
  const openPrincipal = await openPrincipalFor(params.curp);
  const allowed = canRequestLoan({
    principal: params.principal,
    openPrincipal,
    hasOverdueInstallment: overdue,
  });
  if (!allowed.ok) throw new Error(allowed.reason);

  const quote = quoteLoan({
    principal: params.principal,
    termDays: params.termDays,
    installmentCount: params.installmentCount,
    startDate: mexicoTodayIso(),
  });

  const loan = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT curp FROM clients WHERE curp = ${params.curp} FOR UPDATE`;
    const currentOpen = await tx.loan.findMany({
      where: { clientCurp: params.curp, status: { in: [...OPEN_LOAN_STATUSES] } },
    });
    const currentPrincipal = currentOpen.reduce((sum, item) => sum + toNumber(item.principal), 0);
    const today = parseIsoDate(mexicoTodayIso());
    const overdueNow = await tx.installment.findFirst({
      where: {
        dueDate: { lt: today },
        status: { in: ["PENDIENTE", "PARCIAL", "VENCIDO"] },
        loan: { clientCurp: params.curp, status: { in: ["ACTIVO", "VENCIDO"] } },
      },
    });
    const again = canRequestLoan({
      principal: params.principal,
      openPrincipal: currentPrincipal,
      hasOverdueInstallment: Boolean(overdueNow),
    });
    if (!again.ok) throw new Error(again.reason);

    return tx.loan.create({
      data: {
        clientCurp: params.curp,
        principal: quote.principal,
        termMonths: quote.termMonths,
        termDays: quote.termDays,
        installmentCount: quote.installmentCount,
        installmentDays: quote.installmentDays,
        monthlyRate: quote.monthlyRate,
        interestAmount: quote.interestAmount,
        totalDue: quote.totalDue,
        status: "SOLICITADO",
      },
    });
  });

  await writeAudit({
    userId: params.userId,
    action: "LOAN_REQUEST",
    entity: "loan",
    entityId: loan.id,
    detail: `${params.curp} ${quote.principal}`,
  });

  return { loan, quote };
}

export async function disburseLoan(params: {
  loanId: string;
  bankAccountId: string;
  reference: string;
  userId: string;
  receiptMimeType: string;
  receiptBytes: Uint8Array;
}) {
  const loan = await prisma.loan.findUnique({
    where: { id: params.loanId },
    include: { client: true },
  });
  if (!loan || (loan.status !== "SOLICITADO" && loan.status !== "APROBADO")) {
    throw new Error("Este préstamo no se puede dispersar.");
  }
  if (!loan.client.clabe) {
    throw new Error("El cliente no tiene CLABE registrada.");
  }
  if (!params.reference.trim()) {
    throw new Error("Escribe la referencia del depósito.");
  }
  if (!params.receiptBytes.length) {
    throw new Error("Sube el comprobante del depósito.");
  }
  const account = await prisma.bankAccount.findFirst({
    where: { id: params.bankAccountId, kind: "DISPERSION", active: true },
  });
  if (!account) throw new Error("Elige una cuenta de dispersión activa.");

  const startDate = mexicoTodayIso();
  const quote = quoteLoan({
    principal: toNumber(loan.principal),
    termDays: loan.termDays || loan.termMonths * 30,
    installmentCount: loan.installmentCount,
    installmentDays: defaultInstallmentDays(loan.termDays || loan.termMonths * 30, loan.installmentCount),
    startDate,
  });

  const loanNumber = await prisma.$transaction(async (tx) => {
    const [{ next }] = await tx.$queryRaw<Array<{ next: number }>>`
      SELECT nextval('loan_number_seq')::int AS next
    `;
    await tx.loan.update({
      where: { id: loan.id },
      data: {
        loanNumber: next,
        status: "ACTIVO",
        approvedAt: new Date(),
        disbursedAt: parseIsoDate(startDate),
        dueDate: parseIsoDate(quote.dueDate),
        interestAmount: quote.interestAmount,
        totalDue: quote.totalDue,
      },
    });
    await tx.installment.createMany({
      data: quote.installments.map((item) => ({
        loanId: loan.id,
        number: item.number,
        dueDate: parseIsoDate(item.dueDate),
        amount: item.amount,
      })),
    });
    await tx.disbursement.create({
      data: {
        loanId: loan.id,
        bankAccountId: account.id,
        amount: loan.principal,
        reference: params.reference.trim(),
        clientClabe: loan.client.clabe,
        receiptMimeType: params.receiptMimeType,
        receiptBytes: params.receiptBytes.slice(),
        sentAt: new Date(),
      },
    });
    return next;
  });

  const disbursement = await prisma.disbursement.findUnique({ where: { loanId: loan.id } });

  await writeAudit({
    userId: params.userId,
    action: "LOAN_DISBURSE",
    entity: "loan",
    entityId: loan.id,
    detail: `${formatLoanRef(loanNumber)} · ${params.reference}`,
  });

  return {
    loanNumber,
    disbursementId: disbursement?.id ?? "",
    clientName: loan.client.nombre,
    clientPhone: loan.client.phone,
    clientClabe: loan.client.clabe,
    amount: loan.principal,
    reference: params.reference.trim(),
  };
}

export async function conciliatePayment(params: {
  paymentId: string;
  userId: string;
}) {
  await refreshOverdueLoans();
  const payment = await prisma.payment.findUnique({
    where: { id: params.paymentId },
    include: { loan: { include: { installments: { orderBy: { number: "asc" } }, penalty: true } } },
  });
  if (!payment || payment.status !== "PENDIENTE" || !payment.loan) {
    throw new Error("El pago no se puede conciliar.");
  }

  let remaining = toNumber(payment.amount);

  await prisma.$transaction(async (tx) => {
    const penalty = payment.loan?.penalty;
    if (penalty && remaining > 0) {
      const pendingPenalty = toNumber(penalty.amount) - toNumber(penalty.paidAmount);
      if (pendingPenalty > 0) {
        const applied = Math.min(remaining, pendingPenalty);
        remaining = Math.round((remaining - applied) * 100) / 100;
        await tx.penalty.update({
          where: { id: penalty.id },
          data: { paidAmount: toNumber(penalty.paidAmount) + applied },
        });
        await tx.paymentAllocation.create({
          data: { paymentId: payment.id, penaltyId: penalty.id, amount: applied },
        });
      }
    }

    for (const installment of payment.loan?.installments ?? []) {
      if (remaining <= 0) break;
      const pending = toNumber(installment.amount) - toNumber(installment.paidAmount);
      if (pending <= 0) continue;
      const applied = Math.min(remaining, pending);
      remaining = Math.round((remaining - applied) * 100) / 100;
      const paidAmount = toNumber(installment.paidAmount) + applied;
      const paid = paidAmount >= toNumber(installment.amount);
      await tx.installment.update({
        where: { id: installment.id },
        data: {
          paidAmount,
          status: paid ? "PAGADO" : "PARCIAL",
          paidAt: paid ? new Date() : installment.paidAt,
        },
      });
      await tx.paymentAllocation.create({
        data: { paymentId: payment.id, installmentId: installment.id, amount: applied },
      });
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "CONCILIADO" },
    });

    const fresh = await tx.loan.findUnique({
      where: { id: payment.loan!.id },
      include: { installments: true, penalty: true },
    });
    const installmentsPaid = fresh?.installments.every((item) => item.status === "PAGADO");
    const penaltyPaid =
      !fresh?.penalty || toNumber(fresh.penalty.paidAmount) >= toNumber(fresh.penalty.amount);
    if (installmentsPaid && penaltyPaid) {
      await tx.loan.update({
        where: { id: payment.loan!.id },
        data: { status: "LIQUIDADO", settledAt: new Date() },
      });
    }
  });

  await writeAudit({
    userId: params.userId,
    action: "PAYMENT_CONCILIATE",
    entity: "payment",
    entityId: payment.id,
  });
}

export function loanBalance(loan: {
  totalDue: { toString(): string };
  installments: Array<{ amount: { toString(): string }; paidAmount: { toString(): string } }>;
  penalty: { amount: { toString(): string }; paidAmount: { toString(): string } } | null;
}) {
  const pendingInstallments = loan.installments.reduce(
    (sum, item) => sum + Math.max(0, toNumber(item.amount) - toNumber(item.paidAmount)),
    0,
  );
  const pendingPenalty = loan.penalty
    ? Math.max(0, toNumber(loan.penalty.amount) - toNumber(loan.penalty.paidAmount))
    : 0;
  return Math.round((pendingInstallments + pendingPenalty) * 100) / 100;
}

export { toIsoDate };

import {
  ConciliacionBoard,
  type ConciliacionLoan,
  type ConciliacionPayment,
  type PersonaCredito,
} from "@/components/ConciliacionBoard";
import { formatMxDate, toIsoDate } from "@/lib/dates";
import { formatLoanRef } from "@/lib/loan-number";
import { formatMxn } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function ConciliacionPage() {
  await requireAdmin();
  const [loans, accounts, payments] = await Promise.all([
    prisma.loan.findMany({
      where: { status: { in: ["ACTIVO", "VENCIDO"] } },
      include: { client: true },
    }),
    prisma.bankAccount.findMany({ where: { kind: "COBRO", active: true } }),
    prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      include: { client: true, bankAccount: true, loan: true },
    }),
  ]);

  const peopleMap = new Map<string, PersonaCredito>();
  const loanItems: ConciliacionLoan[] = loans.map((loan) => {
    peopleMap.set(loan.clientCurp, {
      curp: loan.clientCurp,
      fullName: loan.client.fullName,
    });
    return {
      id: loan.id,
      curp: loan.clientCurp,
      label: `${formatLoanRef(loan.loanNumber)} · ${loan.client.fullName} · ${formatMxn(loan.principal)}`,
    };
  });
  const people = [...peopleMap.values()].sort((a, b) => a.fullName.localeCompare(b.fullName, "es"));
  const paymentItems: ConciliacionPayment[] = payments.map((payment) => ({
    id: payment.id,
    curp: payment.clientCurp,
    fullName: payment.loan?.loanNumber
      ? `${payment.client.fullName} · ${formatLoanRef(payment.loan.loanNumber)}`
      : payment.client.fullName,
    amountLabel: formatMxn(payment.amount),
    paidAtLabel: formatMxDate(toIsoDate(payment.paidAt)),
    reference: payment.reference,
    accountAlias: payment.bankAccount.alias,
    status: payment.status,
  }));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-black">Conciliación</h1>
      <ConciliacionBoard
        people={people}
        loans={loanItems}
        accounts={accounts.map((item) => ({ id: item.id, alias: item.alias }))}
        payments={paymentItems}
      />
    </div>
  );
}

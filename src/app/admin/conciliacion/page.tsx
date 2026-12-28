import { ConciliateButton, PaymentForm } from "@/components/AdminActions";
import { formatMxDate, toIsoDate } from "@/lib/dates";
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
      include: { client: true, bankAccount: true },
    }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-verde-oscuro">Conciliación</h1>
      <PaymentForm
        loans={loans.map((loan) => ({
          id: loan.id,
          curp: loan.clientCurp,
          label: `${loan.client.fullName} · ${formatMxn(loan.principal)}`,
        }))}
        accounts={accounts.map((item) => ({ id: item.id, alias: item.alias }))}
      />
      {payments.map((payment) => (
        <article key={payment.id} className="card flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-semibold">
              {payment.client.fullName} · {formatMxn(payment.amount)}
            </p>
            <p className="text-sm text-stone-600">
              {formatMxDate(toIsoDate(payment.paidAt))} · {payment.reference} · {payment.bankAccount.alias} · {payment.status}
            </p>
          </div>
          {payment.status === "PENDIENTE" ? <ConciliateButton paymentId={payment.id} /> : null}
        </article>
      ))}
    </div>
  );
}

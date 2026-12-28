import { loanBalance, refreshOverdueLoans } from "@/lib/loan-service";
import { formatMxn, toNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function CarteraPage() {
  await requireAdmin();
  await refreshOverdueLoans();
  const loans = await prisma.loan.findMany({
    where: { status: { in: ["ACTIVO", "VENCIDO"] } },
    include: { client: true, installments: true, penalty: true },
    orderBy: { clientCurp: "asc" },
  });

  const total = loans.reduce((sum, loan) => sum + loanBalance(loan), 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-verde-oscuro">Cuentas por cobrar</h1>
      <section className="card">
        <p className="text-sm text-stone-600">Saldo total por cobrar</p>
        <p className="text-3xl font-bold text-verde-oscuro">{formatMxn(total)}</p>
      </section>
      {loans.map((loan) => (
        <article key={loan.id} className="card">
          <p className="font-semibold">
            {loan.client.fullName} · {loan.clientCurp}
          </p>
          <p className="text-sm">
            Capital {formatMxn(loan.principal)} · Interés {formatMxn(loan.interestAmount)} · Saldo {formatMxn(loanBalance(loan))}
          </p>
          {loan.penalty ? (
            <p className="text-sm text-red-700">
              Multa pendiente {formatMxn(toNumber(loan.penalty.amount) - toNumber(loan.penalty.paidAmount))}
            </p>
          ) : null}
        </article>
      ))}
    </div>
  );
}

import { redirect } from "next/navigation";
import { ClabeForm } from "@/components/ClabeForm";
import { formatMxDate, toIsoDate } from "@/lib/dates";
import { loanBalance, refreshOverdueLoans } from "@/lib/loan-service";
import { formatLoanRef } from "@/lib/loan-number";
import { formatMxn, toNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { AuthFileLink } from "@/components/AuthFileLink";
import { requireClient } from "@/lib/session";

export default async function MisPrestamosPage() {
  const session = await requireClient();
  if (!session.user.clientCurp) redirect("/registro");
  await refreshOverdueLoans();

  const client = await prisma.client.findUnique({
    where: { curp: session.user.clientCurp },
    include: {
      loans: {
        orderBy: { requestedAt: "desc" },
        include: {
          installments: { orderBy: { number: "asc" } },
          penalty: true,
          payments: true,
          disbursement: true,
        },
      },
    },
  });
  if (!client) redirect("/registro");

  const abiertos = client.loans.filter((loan) => loan.status !== "LIQUIDADO" && loan.status !== "RECHAZADO");
  const liquidados = client.loans.filter((loan) => loan.status === "LIQUIDADO");
  const pagos = client.loans.flatMap((loan) => loan.payments);

  return (
    <div className="space-y-6">
      <section className="card">
        <h1 className="text-2xl font-bold text-verde-oscuro">Mis datos</h1>
        <p className="mt-1 text-sm text-stone-600">
          CURP {client.curp} · Estado: {client.status}
          {client.clabe ? ` · CLABE ${client.clabe}` : ""}
        </p>
      </section>
      <ClabeForm currentClabe={client.clabe} />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Préstamos y saldos</h2>
        {abiertos.length === 0 ? <p className="text-sm text-stone-600">No tienes préstamos abiertos.</p> : null}
        {abiertos.map((loan) => (
          <article key={loan.id} className="card space-y-2">
            <p className="font-semibold">
              {loan.status === "ACTIVO" && loan.loanNumber ? `${formatLoanRef(loan.loanNumber)} · ` : ""}
              {formatMxn(loan.principal)} · {loan.status}
            </p>
            <p className="text-sm">Saldo: {formatMxn(loanBalance(loan))}</p>
            <ul className="text-sm text-stone-600">
              {loan.installments.map((item) => (
                <li key={item.id}>
                  Pago {item.number}: {formatMxn(item.amount)} · {formatMxDate(toIsoDate(item.dueDate))} · {item.status}
                </li>
              ))}
            </ul>
            {loan.disbursement?.receiptMimeType ? (
              <AuthFileLink className="text-sm text-verde-oscuro underline" href={`/api/comprobante/${loan.disbursement.id}`}>
                Ver comprobante del depósito
              </AuthFileLink>
            ) : null}
            {loan.penalty ? (
              <p className="text-sm text-red-700">
                Multa: {formatMxn(toNumber(loan.penalty.amount) - toNumber(loan.penalty.paidAmount))}
              </p>
            ) : null}
          </article>
        ))}
      </section>
      <section className="card">
        <h2 className="text-lg font-semibold">Pagos hechos</h2>
        {pagos.length === 0 ? <p className="mt-2 text-sm text-stone-600">Aún no hay pagos registrados.</p> : null}
        <ul className="mt-2 space-y-1 text-sm">
          {pagos.map((pago) => (
            <li key={pago.id}>
              {formatMxn(pago.amount)} · {formatMxDate(toIsoDate(pago.paidAt))} · {pago.status}
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="text-lg font-semibold">Préstamos liquidados</h2>
        {liquidados.length === 0 ? <p className="mt-2 text-sm text-stone-600">Todavía no hay préstamos liquidados.</p> : null}
        <ul className="mt-2 space-y-1 text-sm">
          {liquidados.map((loan) => (
            <li key={loan.id}>
              {formatMxn(loan.principal)} · liquidado
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

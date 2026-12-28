import { loanBalance, refreshOverdueLoans } from "@/lib/loan-service";
import { formatLoanRef } from "@/lib/loan-number";
import { formatMxn, toNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { AuthFileLink } from "@/components/AuthFileLink";
import { requireAdmin } from "@/lib/session";
import { depositReceiptMessage, whatsappLink } from "@/lib/whatsapp";

export default async function CarteraPage() {
  await requireAdmin();
  await refreshOverdueLoans();
  const loans = await prisma.loan.findMany({
    where: { status: { in: ["ACTIVO", "VENCIDO"] } },
    include: { client: true, installments: true, penalty: true, disbursement: true },
    orderBy: { clientCurp: "asc" },
  });

  const total = loans.reduce((sum, loan) => sum + loanBalance(loan), 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-black">Cartera</h1>
      <section className="card">
        <p className="text-sm text-stone-600">Saldo total por cobrar</p>
        <p className="text-3xl font-bold text-verde-oscuro">{formatMxn(total)}</p>
      </section>
      {loans.map((loan) => (
        <article key={loan.id} className="card">
          <p className="font-semibold">
            {formatLoanRef(loan.loanNumber)} · {loan.client.fullName} · {loan.clientCurp}
          </p>
          <p className="text-sm">
            Capital {formatMxn(loan.principal)} · Interés {formatMxn(loan.interestAmount)} · Saldo {formatMxn(loanBalance(loan))}
          </p>
          {loan.penalty ? (
            <p className="text-sm text-red-700">
              Multa pendiente {formatMxn(toNumber(loan.penalty.amount) - toNumber(loan.penalty.paidAmount))}
            </p>
          ) : null}
          {loan.disbursement ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <p className="w-full text-sm text-stone-600">
                Depósito a CLABE {loan.disbursement.clientClabe ?? loan.client.clabe ?? "sin CLABE"} · Ref.{" "}
                {loan.disbursement.reference}
              </p>
              {loan.disbursement.receiptMimeType ? (
                <>
                  <a
                    className="btn"
                    href={whatsappLink(
                      loan.client.phone,
                      depositReceiptMessage({
                        name: loan.client.nombre,
                        amount: formatMxn(loan.principal),
                        clabe: loan.disbursement.clientClabe ?? loan.client.clabe ?? "",
                        reference: loan.disbursement.reference,
                      }),
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Enviar comprobante por WhatsApp
                  </a>
                  <AuthFileLink className="btn-secondary" href={`/api/comprobante/${loan.disbursement.id}`}>
                    Ver comprobante
                  </AuthFileLink>
                </>
              ) : null}
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}

import { DisburseForm } from "@/components/AdminActions";
import { formatMxn } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function PrestamosAdminPage() {
  await requireAdmin();
  const [loans, accounts] = await Promise.all([
    prisma.loan.findMany({
      where: { status: { in: ["SOLICITADO", "APROBADO"] } },
      include: { client: true },
      orderBy: { requestedAt: "desc" },
    }),
    prisma.bankAccount.findMany({ where: { kind: "DISPERSION", active: true } }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-verde-oscuro">Solicitudes y dispersión</h1>
      {loans.length === 0 ? <p className="text-sm text-stone-600">No hay solicitudes pendientes.</p> : null}
      {loans.map((loan) => (
        <article key={loan.id} className="card">
          <p className="font-semibold">
            {loan.client.fullName} · {formatMxn(loan.principal)} · {loan.termMonths} mes(es) · {loan.installmentCount} pago(s)
          </p>
          <p className="text-sm text-stone-600">CURP {loan.clientCurp}</p>
          <DisburseForm loanId={loan.id} accounts={accounts.map((item) => ({ id: item.id, alias: item.alias }))} />
        </article>
      ))}
    </div>
  );
}

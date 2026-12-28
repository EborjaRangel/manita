import { formatMxDate, toIsoDate } from "@/lib/dates";
import { refreshOverdueLoans } from "@/lib/loan-service";
import { formatMxn } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function VencimientosPage() {
  await requireAdmin();
  await refreshOverdueLoans();
  const installments = await prisma.installment.findMany({
    where: { status: { in: ["PENDIENTE", "PARCIAL", "VENCIDO"] } },
    include: { loan: { include: { client: true } } },
    orderBy: { dueDate: "asc" },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-verde-oscuro">Vencimientos</h1>
      <div className="overflow-x-auto card">
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-2">Persona</th>
              <th>CURP</th>
              <th>Pago</th>
              <th>Fecha</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {installments.map((item) => (
              <tr key={item.id} className="border-b border-emerald-50">
                <td className="py-2">{item.loan.client.fullName}</td>
                <td>{item.loan.clientCurp}</td>
                <td>{formatMxn(item.amount)}</td>
                <td>{formatMxDate(toIsoDate(item.dueDate))}</td>
                <td>{item.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import {
  VencimientosBoard,
  type PersonaCredito,
  type VencimientoItem,
} from "@/components/VencimientosBoard";
import { formatMxDate, toIsoDate } from "@/lib/dates";
import { refreshOverdueLoans } from "@/lib/loan-service";
import { formatLoanRef } from "@/lib/loan-number";
import { formatMxn } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function VencimientosPage() {
  await requireAdmin();
  await refreshOverdueLoans();
  const loans = await prisma.loan.findMany({
    where: { status: { in: ["ACTIVO", "VENCIDO"] } },
    include: {
      client: true,
      installments: {
        where: { status: { in: ["PENDIENTE", "PARCIAL", "VENCIDO"] } },
      },
    },
  });

  const peopleMap = new Map<string, PersonaCredito>();
  const items: VencimientoItem[] = [];

  for (const loan of loans) {
    peopleMap.set(loan.clientCurp, {
      curp: loan.clientCurp,
      fullName: loan.client.fullName,
    });
    for (const installment of loan.installments) {
      const dueDate = toIsoDate(installment.dueDate);
      items.push({
        id: installment.id,
        curp: loan.clientCurp,
        fullName: loan.client.fullName,
        loanLabel: `${formatLoanRef(loan.loanNumber)} · ${formatMxn(loan.principal)}`,
        paymentLabel: `${installment.number} · ${formatMxn(installment.amount)}`,
        dueDate,
        dueDateLabel: formatMxDate(dueDate),
        status: installment.status,
      });
    }
  }

  const people = [...peopleMap.values()].sort((a, b) => a.fullName.localeCompare(b.fullName, "es"));
  items.sort((a, b) => {
    const byDate = a.dueDate.localeCompare(b.dueDate);
    if (byDate !== 0) return byDate;
    const byName = a.fullName.localeCompare(b.fullName, "es");
    if (byName !== 0) return byName;
    return a.paymentLabel.localeCompare(b.paymentLabel, "es");
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-black">Vencimientos</h1>
      <VencimientosBoard people={people} items={items} />
    </div>
  );
}

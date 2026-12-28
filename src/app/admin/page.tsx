import Link from "next/link";
import { addDays, mexicoTodayIso, parseIsoDate } from "@/lib/dates";
import { refreshOverdueLoans } from "@/lib/loan-service";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function AdminPage() {
  await requireAdmin();
  await refreshOverdueLoans();
  const today = mexicoTodayIso();
  const tomorrow = addDays(today, 1);
  const [pendientes, solicitudes, avisos, pagos] = await Promise.all([
    prisma.client.count({ where: { status: "PENDIENTE" } }),
    prisma.loan.count({ where: { status: "SOLICITADO" } }),
    prisma.installment.count({
      where: {
        status: { in: ["PENDIENTE", "PARCIAL", "VENCIDO"] },
        loan: { status: { in: ["ACTIVO", "VENCIDO"] } },
        OR: [{ dueDate: parseIsoDate(today) }, { dueDate: parseIsoDate(tomorrow) }, { status: "VENCIDO" }],
      },
    }),
    prisma.payment.count({ where: { status: "PENDIENTE" } }),
  ]);

  const cards = [
    { href: "/admin/registros", label: "Registros por aprobar", value: pendientes },
    { href: "/admin/prestamos", label: "Solicitudes", value: solicitudes },
    { href: "/admin/cobranza", label: "Avisos de cobranza", value: avisos },
    { href: "/admin/conciliacion", label: "Pagos por conciliar", value: pagos },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-black">Panel de Manita</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="card">
            <p className="text-sm text-stone-600">{card.label}</p>
            <p className="mt-2 text-3xl font-bold text-verde-oscuro">{card.value}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

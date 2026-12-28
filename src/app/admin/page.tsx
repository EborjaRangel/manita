import Link from "next/link";
import { refreshOverdueLoans } from "@/lib/loan-service";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function AdminPage() {
  await requireAdmin();
  await refreshOverdueLoans();
  const [pendientes, solicitudes, vencidos, pagos] = await Promise.all([
    prisma.client.count({ where: { status: "PENDIENTE" } }),
    prisma.loan.count({ where: { status: "SOLICITADO" } }),
    prisma.loan.count({ where: { status: "VENCIDO" } }),
    prisma.payment.count({ where: { status: "PENDIENTE" } }),
  ]);

  const cards = [
    { href: "/admin/registros", label: "Registros por aprobar", value: pendientes },
    { href: "/admin/prestamos", label: "Solicitudes", value: solicitudes },
    { href: "/admin/cobranza", label: "Préstamos vencidos", value: vencidos },
    { href: "/admin/conciliacion", label: "Pagos por conciliar", value: pagos },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-verde-oscuro">Panel de Manita</h1>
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

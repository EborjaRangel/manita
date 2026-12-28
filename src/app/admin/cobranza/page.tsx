import { formatMxDate, mexicoTodayIso, parseIsoDate, toIsoDate } from "@/lib/dates";
import { refreshOverdueLoans } from "@/lib/loan-service";
import { formatMxn } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { friendlyReminder, whatsappLink } from "@/lib/whatsapp";

export default async function CobranzaPage() {
  await requireAdmin();
  await refreshOverdueLoans();
  const today = mexicoTodayIso();
  const [dueToday, overdue, cobro] = await Promise.all([
    prisma.installment.findMany({
      where: {
        dueDate: parseIsoDate(today),
        status: { in: ["PENDIENTE", "PARCIAL"] },
      },
      include: { loan: { include: { client: true } } },
    }),
    prisma.installment.findMany({
      where: { status: "VENCIDO" },
      include: { loan: { include: { client: true } } },
    }),
    prisma.bankAccount.findFirst({ where: { kind: "COBRO", active: true } }),
  ]);

  const accountHint = cobro ? `${cobro.bankName} CLABE ${cobro.clabe}` : undefined;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-verde-oscuro">Cobranza de hoy</h1>
      <section className="space-y-3">
        <h2 className="font-semibold">Vencen hoy, {formatMxDate(today)}</h2>
        {dueToday.length === 0 ? <p className="text-sm text-stone-600">Hoy no hay vencimientos.</p> : null}
        {dueToday.map((item) => {
          const message = friendlyReminder({
            name: item.loan.client.nombre,
            amount: formatMxn(item.amount),
            dueDate: formatMxDate(toIsoDate(item.dueDate)),
            accountHint,
          });
          return (
            <article key={item.id} className="card flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-semibold">{item.loan.client.fullName}</p>
                <p className="text-sm text-stone-600">
                  {formatMxn(item.amount)} · {item.loan.client.phone}
                </p>
              </div>
              <a className="btn" href={whatsappLink(item.loan.client.phone, message)} target="_blank" rel="noreferrer">
                WhatsApp amable
              </a>
            </article>
          );
        })}
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">Pagos vencidos</h2>
        {overdue.map((item) => (
          <article key={item.id} className="card">
            <p className="font-semibold">{item.loan.client.fullName}</p>
            <p className="text-sm text-red-700">
              {formatMxn(item.amount)} vencido el {formatMxDate(toIsoDate(item.dueDate))}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}

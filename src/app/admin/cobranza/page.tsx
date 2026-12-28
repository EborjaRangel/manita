import { formatMxDate, toIsoDate } from "@/lib/dates";
import { loadCobranzaBoard, remainingInstallment, reminderForInstallment } from "@/lib/cobranza";
import { formatLoanRef } from "@/lib/loan-number";
import { formatMxn } from "@/lib/money";
import { requireAdmin } from "@/lib/session";
import { whatsappLink } from "@/lib/whatsapp";

function AvisoCobranza({
  name,
  phone,
  amount,
  detail,
  message,
  tone = "normal",
}: {
  name: string;
  phone: string;
  amount: string;
  detail: string;
  message: string;
  tone?: "normal" | "overdue";
}) {
  return (
    <article className="card flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="font-semibold">{name}</p>
        <p className={`text-sm ${tone === "overdue" ? "text-red-700" : "text-stone-600"}`}>
          {amount} · {phone} · {detail}
        </p>
      </div>
      <a className="btn" href={whatsappLink(phone, message)} target="_blank" rel="noreferrer">
        WhatsApp amable
      </a>
    </article>
  );
}

export default async function CobranzaPage() {
  await requireAdmin();
  const board = await loadCobranzaBoard();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-black">Cobranza</h1>
      <p className="text-sm text-stone-600">
        Desde un día antes del vencimiento aparecen los avisos para mandar el mensaje.
        {board.autoSendReady
          ? " El sistema también envía el WhatsApp automático un día antes."
          : " El envío automático queda listo cuando se conecte WhatsApp; mientras tanto puedes mandarlo desde aquí."}
      </p>
      <section className="space-y-3">
        <h2 className="font-semibold">Vencen mañana, {formatMxDate(board.tomorrow)}</h2>
        {board.dueTomorrow.length === 0 ? (
          <p className="text-sm text-stone-600">Mañana no hay vencimientos.</p>
        ) : null}
        {board.dueTomorrow.map((item) => (
          <AvisoCobranza
            key={item.id}
            name={`${item.loan.client.fullName} · ${formatLoanRef(item.loan.loanNumber)}`}
            phone={item.loan.client.phone}
            amount={formatMxn(remainingInstallment(item.amount, item.paidAmount))}
            detail={
              item.reminderSentAt
                ? `Vence ${formatMxDate(toIsoDate(item.dueDate))} · aviso enviado`
                : `Vence ${formatMxDate(toIsoDate(item.dueDate))}`
            }
            message={reminderForInstallment(item, board.accountHint)}
          />
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">Vencen hoy, {formatMxDate(board.today)}</h2>
        {board.dueToday.length === 0 ? <p className="text-sm text-stone-600">Hoy no hay vencimientos.</p> : null}
        {board.dueToday.map((item) => (
          <AvisoCobranza
            key={item.id}
            name={`${item.loan.client.fullName} · ${formatLoanRef(item.loan.loanNumber)}`}
            phone={item.loan.client.phone}
            amount={formatMxn(remainingInstallment(item.amount, item.paidAmount))}
            detail={`Vence ${formatMxDate(toIsoDate(item.dueDate))}`}
            message={reminderForInstallment(item, board.accountHint)}
          />
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">Pagos vencidos</h2>
        {board.overdue.length === 0 ? <p className="text-sm text-stone-600">No hay pagos vencidos.</p> : null}
        {board.overdue.map((item) => (
          <AvisoCobranza
            key={item.id}
            name={`${item.loan.client.fullName} · ${formatLoanRef(item.loan.loanNumber)}`}
            phone={item.loan.client.phone}
            amount={formatMxn(remainingInstallment(item.amount, item.paidAmount))}
            detail={`Venció el ${formatMxDate(toIsoDate(item.dueDate))}`}
            message={reminderForInstallment(item, board.accountHint)}
            tone="overdue"
          />
        ))}
      </section>
    </div>
  );
}

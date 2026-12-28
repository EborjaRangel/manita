import { AuthFileLink } from "@/components/AuthFileLink";
import { ClabeForm } from "@/components/ClabeForm";
import type { ClientePrestamosView } from "@/lib/cliente-prestamos";

export function ClientePrestamosPanel({
  client,
  heading = "Mis datos",
  allowClabeEdit = false,
}: {
  client: ClientePrestamosView;
  heading?: string;
  allowClabeEdit?: boolean;
}) {
  return (
    <div className="space-y-6">
      <section className="card">
        <h2 className="text-2xl font-bold text-verde-oscuro">{heading}</h2>
        <p className="mt-1 text-sm text-stone-600">
          CURP {client.curp} · Estado: {client.status}
          {client.clabe ? ` · CLABE ${client.clabe}` : ""}
        </p>
      </section>
      {allowClabeEdit ? <ClabeForm currentClabe={client.clabe} /> : null}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Préstamos y saldos</h2>
        {client.abiertos.length === 0 ? <p className="text-sm text-stone-600">No tienes préstamos abiertos.</p> : null}
        {client.abiertos.map((loan) => (
          <article key={loan.id} className="card space-y-2">
            <p className="font-semibold">{loan.title}</p>
            <p className="text-sm">Saldo: {loan.balanceLabel}</p>
            <ul className="text-sm text-stone-600">
              {loan.installments.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {loan.receiptHref ? (
              <AuthFileLink className="text-sm text-verde-oscuro underline" href={loan.receiptHref}>
                Ver comprobante del depósito
              </AuthFileLink>
            ) : null}
            {loan.penaltyLabel ? <p className="text-sm text-red-700">Multa: {loan.penaltyLabel}</p> : null}
          </article>
        ))}
      </section>
      <section className="card">
        <h2 className="text-lg font-semibold">Pagos hechos</h2>
        {client.pagos.length === 0 ? <p className="mt-2 text-sm text-stone-600">Aún no hay pagos registrados.</p> : null}
        <ul className="mt-2 space-y-3 text-sm">
          {client.pagos.map((pago) => (
            <li key={pago.id}>
              <p>{pago.label}</p>
              {pago.details.length > 0 ? (
                <ul className="mt-1 space-y-0.5 text-stone-600">
                  {pago.details.map((detail, index) => (
                    <li key={`${pago.id}-${index}`}>{detail}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="text-lg font-semibold">Préstamos liquidados</h2>
        {client.liquidados.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">Todavía no hay préstamos liquidados.</p>
        ) : null}
        <ul className="mt-2 space-y-1 text-sm">
          {client.liquidados.map((loan) => (
            <li key={loan.id}>{loan.label}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

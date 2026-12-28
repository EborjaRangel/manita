"use client";

import { useMemo, useState } from "react";
import { ConciliateButton, PaymentForm } from "@/components/AdminActions";

export type PersonaCredito = {
  curp: string;
  fullName: string;
};

export type ConciliacionLoan = {
  id: string;
  curp: string;
  label: string;
};

export type ConciliacionPayment = {
  id: string;
  curp: string;
  fullName: string;
  amountLabel: string;
  paidAtLabel: string;
  reference: string;
  accountAlias: string;
  status: string;
};

export function ConciliacionBoard({
  people,
  loans,
  accounts,
  payments,
}: {
  people: PersonaCredito[];
  loans: ConciliacionLoan[];
  accounts: Array<{ id: string; alias: string }>;
  payments: ConciliacionPayment[];
}) {
  const [curp, setCurp] = useState("");
  const visibleLoans = useMemo(
    () => (curp ? loans.filter((loan) => loan.curp === curp) : loans),
    [curp, loans],
  );
  const visiblePayments = useMemo(
    () => (curp ? payments.filter((payment) => payment.curp === curp) : payments),
    [curp, payments],
  );

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-1.5">
        <label htmlFor="persona-conciliacion" className="text-sm font-medium text-stone-700">
          Persona con crédito activo
        </label>
        <select
          id="persona-conciliacion"
          className="input"
          value={curp}
          onChange={(event) => setCurp(event.target.value)}
        >
          <option value="">Todos</option>
          {people.map((person) => (
            <option key={person.curp} value={person.curp}>
              {person.fullName}
            </option>
          ))}
        </select>
      </div>
      {visibleLoans.length > 0 ? (
        <PaymentForm key={curp || "todos"} loans={visibleLoans} accounts={accounts} />
      ) : (
        <p className="text-sm text-stone-600">Esta persona no tiene un crédito activo para registrar pagos.</p>
      )}
      {visiblePayments.length === 0 ? (
        <p className="text-sm text-stone-600">
          {curp ? "Esta persona no tiene pagos registrados." : "No hay pagos registrados."}
        </p>
      ) : (
        visiblePayments.map((payment) => (
          <article key={payment.id} className="card flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="font-semibold">
                {payment.fullName} · {payment.amountLabel}
              </p>
              <p className="text-sm text-stone-600">
                {payment.paidAtLabel} · {payment.reference} · {payment.accountAlias} · {payment.status}
              </p>
            </div>
            {payment.status === "PENDIENTE" ? <ConciliateButton paymentId={payment.id} /> : null}
          </article>
        ))
      )}
    </div>
  );
}

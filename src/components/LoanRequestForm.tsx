"use client";

import { Form, Formik } from "formik";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addDays, formatMxDate, mexicoTodayIso, weekdayMx } from "@/lib/dates";
import { quoteLoan } from "@/lib/loan-rules";
import { formatMxn } from "@/lib/money";
import { loanRequestSchema } from "@/lib/validations";

export function LoanRequestForm({ openPrincipal }: { openPrincipal: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const startDate = mexicoTodayIso();

  return (
    <Formik
      initialValues={{ principal: 500, installmentCount: 1, termDays: 30, installmentDays: [30] }}
      validationSchema={loanRequestSchema}
      onSubmit={async (values, helpers) => {
        setError("");
        const quoted = quoteLoan({
          principal: Number(values.principal),
          termDays: Number(values.termDays),
          installmentCount: Number(values.installmentCount),
          startDate,
        });
        const response = await fetch("/api/prestamos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            principal: Number(values.principal),
            installmentCount: quoted.installmentCount,
            termDays: quoted.termDays,
            installmentDays: quoted.installmentDays,
          }),
        });
        const data = (await response.json()) as { error?: string };
        if (!response.ok) {
          setError(data.error ?? "No se pudo enviar la solicitud");
          helpers.setSubmitting(false);
          return;
        }
        router.push("/mis-prestamos");
        router.refresh();
      }}
    >
      {({ values, setFieldValue, isSubmitting }) => {
        let quote;
        try {
          quote = quoteLoan({
            principal: Number(values.principal),
            termDays: Number(values.termDays),
            installmentCount: Number(values.installmentCount),
            startDate,
          });
        } catch {
          quote = null;
        }

        const dueDate = addDays(startDate, Number(values.termDays));

        return (
          <Form className="card space-y-4">
            <h1 className="text-2xl font-bold text-verde-oscuro">Solicitar préstamo</h1>
            <p className="text-sm text-stone-600">
              Capital abierto actual: {formatMxn(openPrincipal)}. El tope acumulado es $2,000.
            </p>
            <label className="block text-sm font-medium">
              Monto
              <input
                className="input mt-1"
                type="number"
                min={500}
                max={2000}
                step={50}
                value={values.principal}
                onChange={(event) => setFieldValue("principal", Number(event.target.value))}
              />
            </label>
            <label className="block text-sm font-medium">
              Número de pagos
              <select
                className="input mt-1"
                value={values.installmentCount}
                onChange={(event) => {
                  const count = Number(event.target.value);
                  const termDays = Math.max(count, Number(values.termDays));
                  void setFieldValue("installmentCount", count);
                  void setFieldValue("termDays", termDays);
                  try {
                    const next = quoteLoan({
                      principal: Number(values.principal),
                      termDays,
                      installmentCount: count,
                      startDate,
                    });
                    void setFieldValue("installmentDays", next.installmentDays);
                  } catch {
                    void setFieldValue("installmentDays", []);
                  }
                }}
              >
                <option value={1}>1 pago</option>
                <option value={2}>2 pagos</option>
                <option value={3}>3 pagos</option>
                <option value={4}>4 pagos</option>
              </select>
            </label>

            <label className="block space-y-2 rounded-xl bg-emerald-50 p-4">
              <span className="text-sm font-medium text-verde-oscuro">Fecha de pago</span>
              <input
                className="loan-day-slider w-full"
                type="range"
                min={1}
                max={60}
                step={1}
                value={values.termDays}
                onChange={(event) => {
                  const termDays = Number(event.target.value);
                  void setFieldValue("termDays", termDays);
                  try {
                    const next = quoteLoan({
                      principal: Number(values.principal),
                      termDays,
                      installmentCount: Number(values.installmentCount),
                      startDate,
                    });
                    void setFieldValue("installmentDays", next.installmentDays);
                  } catch {
                    void setFieldValue("installmentDays", []);
                  }
                }}
              />
              <div className="flex justify-between text-xs text-stone-500">
                <span>1 día</span>
                <span>60 días</span>
              </div>
              <p className="text-sm text-stone-600">
                Hoy, día del préstamo: {weekdayMx(startDate)} {formatMxDate(startDate)}
              </p>
              <p className="text-sm font-semibold text-verde-oscuro">
                {weekdayMx(dueDate)} {formatMxDate(dueDate)} · día {values.termDays}
              </p>
              <p className="text-sm text-stone-600">
                Los pagos se prorratean entre hoy y la fecha que elijas.
              </p>
            </label>

            {!quote ? (
              <p className="text-sm text-red-600">
                Elige un plazo de al menos un día por cada pago, y un monto entre $500 y $2,000.
              </p>
            ) : null}

            {quote ? (
              <div className="space-y-3">
                {quote.installments.map((payment, index) => {
                  const previousDay = index === 0 ? 0 : quote.installmentDays[index - 1];
                  const periodDays = quote.installmentDays[index] - previousDay;
                  const previousLabel =
                    index === 0
                      ? `hoy ${formatMxDate(startDate)}`
                      : `${weekdayMx(quote.installments[index - 1].dueDate)} ${formatMxDate(quote.installments[index - 1].dueDate)}`;
                  return (
                    <article key={payment.number} className="rounded-xl bg-emerald-50 p-4 text-sm">
                      <p className="font-medium text-verde-oscuro">Pago {payment.number}</p>
                      <p className="font-semibold text-verde-oscuro">
                        {weekdayMx(payment.dueDate)} {formatMxDate(payment.dueDate)} · día {quote.installmentDays[index]}
                      </p>
                      <p className="text-stone-600">
                        {periodDays} {periodDays === 1 ? "día" : "días"} desde {previousLabel}
                      </p>
                      <p>Debes pagar {formatMxn(payment.amount)}</p>
                    </article>
                  );
                })}
                <div className="rounded-xl bg-emerald-50 p-4 text-sm">
                  <p>
                    Plazo: {quote.termDays} {quote.termDays === 1 ? "día natural" : "días naturales"}
                  </p>
                  <p>Interés: {formatMxn(quote.interestAmount)}</p>
                  <p className="font-semibold">Total a pagar: {formatMxn(quote.totalDue)}</p>
                  <p className="text-stone-600">Cada pago se redondea al siguiente múltiplo de $50.</p>
                </div>
              </div>
            ) : null}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button type="submit" className="btn" disabled={isSubmitting || !quote}>
              Enviar solicitud
            </button>
          </Form>
        );
      }}
    </Formik>
  );
}

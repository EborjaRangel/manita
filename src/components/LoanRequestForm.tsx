"use client";

import { Form, Formik } from "formik";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatMxDate, mexicoTodayIso } from "@/lib/dates";
import { quoteLoan } from "@/lib/loan-rules";
import { formatMxn } from "@/lib/money";
import { loanRequestSchema } from "@/lib/validations";

function QuotePreview({
  principal,
  termMonths,
  installmentCount,
}: {
  principal: number;
  termMonths: number;
  installmentCount: number;
}) {
  try {
    const quote = quoteLoan({
      principal,
      termMonths,
      installmentCount,
      startDate: mexicoTodayIso(),
    });
    return (
      <div className="rounded-xl bg-emerald-50 p-4 text-sm">
        <p>Interés: {formatMxn(quote.interestAmount)}</p>
        <p>Total a pagar: {formatMxn(quote.totalDue)}</p>
        <p>Fecha límite: {formatMxDate(quote.dueDate)}</p>
        <ul className="mt-2 list-disc pl-5">
          {quote.installments.map((item) => (
            <li key={item.number}>
              Pago {item.number}: {formatMxn(item.amount)} el {formatMxDate(item.dueDate)}
            </li>
          ))}
        </ul>
      </div>
    );
  } catch {
    return null;
  }
}

export function LoanRequestForm({ openPrincipal }: { openPrincipal: number }) {
  const router = useRouter();
  const [error, setError] = useState("");

  return (
    <Formik
      initialValues={{ principal: 500, termMonths: 1, installmentCount: 1 }}
      validationSchema={loanRequestSchema}
      onSubmit={async (values, helpers) => {
        setError("");
        const response = await fetch("/api/prestamos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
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
              Plazo
              <select
                className="input mt-1"
                value={values.termMonths}
                onChange={(event) => setFieldValue("termMonths", Number(event.target.value))}
              >
                <option value={1}>1 mes</option>
                <option value={2}>2 meses</option>
              </select>
            </label>
            <label className="block text-sm font-medium">
              Número de pagos
              <select
                className="input mt-1"
                value={values.installmentCount}
                onChange={(event) => setFieldValue("installmentCount", Number(event.target.value))}
              >
                <option value={1}>1 pago</option>
                <option value={2}>2 pagos</option>
                <option value={3}>3 pagos</option>
                <option value={4}>4 pagos</option>
              </select>
            </label>
            <QuotePreview
              principal={Number(values.principal)}
              termMonths={Number(values.termMonths)}
              installmentCount={Number(values.installmentCount)}
            />
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button type="submit" className="btn" disabled={isSubmitting}>
              Enviar solicitud
            </button>
          </Form>
        );
      }}
    </Formik>
  );
}

"use client";

import { useMemo, useState } from "react";

export type PersonaCredito = {
  curp: string;
  fullName: string;
};

export type VencimientoItem = {
  id: string;
  curp: string;
  fullName: string;
  loanLabel: string;
  paymentLabel: string;
  dueDate: string;
  dueDateLabel: string;
  status: string;
};

export function VencimientosBoard({
  people,
  items,
}: {
  people: PersonaCredito[];
  items: VencimientoItem[];
}) {
  const [curp, setCurp] = useState("");
  const visibles = useMemo(
    () => (curp ? items.filter((item) => item.curp === curp) : items),
    [curp, items],
  );

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-1.5">
        <label htmlFor="persona-vencimientos" className="text-sm font-medium text-stone-700">
          Persona con crédito activo
        </label>
        <select
          id="persona-vencimientos"
          className="input"
          value={curp}
          onChange={(event) => setCurp(event.target.value)}
        >
          <option value="">Todas las personas</option>
          {people.map((person) => (
            <option key={person.curp} value={person.curp}>
              {person.fullName}
            </option>
          ))}
        </select>
      </div>
      {visibles.length === 0 ? (
        <p className="text-sm text-stone-600">
          {curp ? "Esta persona no tiene vencimientos pendientes." : "No hay vencimientos pendientes."}
        </p>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {visibles.map((item) => (
              <article key={item.id} className="card space-y-1">
                <p className="font-semibold">{item.fullName}</p>
                <p className="text-sm text-stone-600">CURP {item.curp}</p>
                <p className="text-sm">
                  Préstamo {item.loanLabel} · Pago {item.paymentLabel}
                </p>
                <p className="text-sm">
                  Vence {item.dueDateLabel} · {item.status}
                </p>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto card md:block">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-2 pr-4">Persona</th>
                  <th className="pr-4">CURP</th>
                  <th className="pr-4">Préstamo</th>
                  <th className="pr-4">Pago</th>
                  <th className="pr-4">Fecha</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((item) => (
                  <tr key={item.id} className="border-b border-emerald-50">
                    <td className="py-2 pr-4 whitespace-nowrap">{item.fullName}</td>
                    <td className="pr-4 whitespace-nowrap">{item.curp}</td>
                    <td className="pr-4 whitespace-nowrap">{item.loanLabel}</td>
                    <td className="pr-4 whitespace-nowrap">{item.paymentLabel}</td>
                    <td className="pr-4 whitespace-nowrap">{item.dueDateLabel}</td>
                    <td className="whitespace-nowrap">{item.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

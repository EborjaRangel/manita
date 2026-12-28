"use client";

import { useMemo, useState } from "react";
import { ClientePrestamosPanel } from "@/components/ClientePrestamosPanel";
import type { ClientePrestamosView } from "@/lib/cliente-prestamos";

export type HistoricoCliente = ClientePrestamosView & {
  fullName: string;
};

export function HistoricoBoard({ clients }: { clients: HistoricoCliente[] }) {
  const [curp, setCurp] = useState("");
  const visibles = useMemo(
    () => (curp ? clients.filter((client) => client.curp === curp) : clients),
    [clients, curp],
  );

  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-1.5">
        <label htmlFor="persona-historico" className="text-sm font-medium text-stone-700">
          Cliente
        </label>
        <select
          id="persona-historico"
          className="input"
          value={curp}
          onChange={(event) => setCurp(event.target.value)}
        >
          <option value="">Todos</option>
          {clients.map((client) => (
            <option key={client.curp} value={client.curp}>
              {client.fullName}
            </option>
          ))}
        </select>
      </div>
      {visibles.length === 0 ? <p className="text-sm text-stone-600">No hay clientes para mostrar.</p> : null}
      {visibles.map((client) => (
        <section key={client.curp} className="space-y-3">
          <ClientePrestamosPanel client={client} heading={client.fullName} />
        </section>
      ))}
    </div>
  );
}

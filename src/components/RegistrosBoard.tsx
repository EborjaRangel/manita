"use client";

import { useMemo, useState } from "react";
import { ApproveButtons } from "@/components/AdminActions";
import { AuthFileLink } from "@/components/AuthFileLink";

const ESTADOS = ["PENDIENTE", "APROBADO", "RECHAZADO"] as const;
type EstadoRegistro = (typeof ESTADOS)[number];

export type RegistroItem = {
  curp: string;
  fullName: string;
  status: EstadoRegistro;
  birthDate: string;
  createdAt: string;
  phone: string;
  clabe: string | null;
  referral: {
    referrerName: string;
    referrerPhone: string;
    verified: boolean;
  } | null;
  ineId: string | null;
};

export function RegistrosBoard({
  clients,
  initialEstado,
}: {
  clients: RegistroItem[];
  initialEstado: EstadoRegistro;
}) {
  const [estado, setEstado] = useState<EstadoRegistro>(initialEstado);
  const conteos = useMemo(
    () => ({
      PENDIENTE: clients.filter((client) => client.status === "PENDIENTE").length,
      APROBADO: clients.filter((client) => client.status === "APROBADO").length,
      RECHAZADO: clients.filter((client) => client.status === "RECHAZADO").length,
    }),
    [clients],
  );
  const visibles = clients.filter((client) => client.status === estado);

  function cambiarEstado(next: EstadoRegistro) {
    setEstado(next);
    const url = new URL(window.location.href);
    url.searchParams.set("estado", next);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {ESTADOS.map((item) => (
          <button
            key={item}
            type="button"
            className={item === estado ? "btn" : "btn-secondary"}
            onClick={() => cambiarEstado(item)}
          >
            {item} {conteos[item]}
          </button>
        ))}
      </div>
      {visibles.length === 0 ? (
        <p className="text-sm text-stone-600">
          {estado === "PENDIENTE"
            ? "No hay registros pendientes."
            : estado === "APROBADO"
              ? "No hay registros aprobados."
              : "No hay registros rechazados."}
        </p>
      ) : null}
      {visibles.map((client) => (
        <article key={client.curp} className="card space-y-2">
          <p className="font-semibold">
            {client.fullName} · {client.status}
          </p>
          <p className="text-sm text-stone-600">
            CURP {client.curp} · {client.birthDate} · {client.createdAt} · {client.phone}
            {client.clabe ? ` · CLABE ${client.clabe}` : " · Sin CLABE"}
          </p>
          {client.referral ? (
            <p className="text-sm">
              Referido: {client.referral.referrerName} · {client.referral.referrerPhone}
              {client.referral.verified ? " · verificado" : " · por verificar"}
            </p>
          ) : null}
          {client.ineId ? (
            <AuthFileLink className="text-sm text-verde-oscuro underline" href={`/api/ine/${client.ineId}`}>
              Ver INE
            </AuthFileLink>
          ) : null}
          {client.status === "PENDIENTE" ? <ApproveButtons curp={client.curp} /> : null}
        </article>
      ))}
    </div>
  );
}

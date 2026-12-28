"use client";

import { AuthFileLink } from "@/components/AuthFileLink";

export type RegistroDatosValues = {
  username: string | null;
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  curp: string;
  birthDate: string;
  claveElector: string;
  seccion: string;
  phone: string;
  clabe: string | null;
  status: string;
  referrerName: string;
  referrerPhone: string;
  ineId: string | null;
};

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-medium text-stone-700">{label}</p>
      <input className="input bg-stone-50" value={value} readOnly disabled />
    </div>
  );
}

export function RegistroDatos({ data }: { data: RegistroDatosValues }) {
  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <h1 className="text-2xl font-bold text-verde-oscuro">Registro</h1>
        <p className="text-sm text-stone-600">
          Estos son tus datos registrados. Aquí solo se pueden consultar.
        </p>
      </section>

      <div className="card grid gap-4 md:grid-cols-2">
        <ReadOnlyField label="Usuario" value={data.username ?? ""} />
        <ReadOnlyField label="Estado" value={data.status} />
      </div>

      <div className="card grid gap-4 md:grid-cols-2">
        <ReadOnlyField label="Nombre" value={data.nombre} />
        <ReadOnlyField label="Apellido paterno" value={data.apellidoPaterno} />
        <ReadOnlyField label="Apellido materno" value={data.apellidoMaterno} />
        <ReadOnlyField label="CURP" value={data.curp} />
        <ReadOnlyField label="Fecha de nacimiento" value={data.birthDate} />
        <ReadOnlyField label="Clave de elector" value={data.claveElector} />
        <ReadOnlyField label="Sección" value={data.seccion} />
        <ReadOnlyField label="Tu teléfono" value={data.phone} />
        <ReadOnlyField label="Nombre de quien te refirió" value={data.referrerName} />
        <ReadOnlyField label="Teléfono de quien te refirió" value={data.referrerPhone} />
        <ReadOnlyField label="CLABE para el depósito" value={data.clabe ?? ""} />
        {data.ineId ? (
          <div className="flex flex-col justify-end gap-1.5">
            <p className="text-sm font-medium text-stone-700">INE</p>
            <AuthFileLink className="btn-secondary w-fit" href={`/api/ine/${data.ineId}`}>
              Ver INE
            </AuthFileLink>
          </div>
        ) : null}
      </div>
    </div>
  );
}

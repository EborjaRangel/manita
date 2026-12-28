import { ApproveButtons } from "@/components/AdminActions";
import { formatMxDate, toIsoDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function RegistrosPage() {
  await requireAdmin();
  const clients = await prisma.client.findMany({
    orderBy: { createdAt: "desc" },
    include: { referral: true, ineDocuments: true },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-black">Registros</h1>
      {clients.map((client) => (
        <article key={client.curp} className="card space-y-2">
          <p className="font-semibold">
            {client.fullName} · {client.status}
          </p>
          <p className="text-sm text-stone-600">
            CURP {client.curp} · {formatMxDate(toIsoDate(client.birthDate))} · {client.phone}
            {client.clabe ? ` · CLABE ${client.clabe}` : " · Sin CLABE"}
          </p>
          {client.referral ? (
            <p className="text-sm">
              Referido: {client.referral.referrerName} · {client.referral.referrerPhone}
              {client.referral.verifiedAt ? " · verificado" : " · por verificar"}
            </p>
          ) : null}
          {client.ineDocuments[0] ? (
            <a className="text-sm text-verde-oscuro underline" href={`/api/ine/${client.ineDocuments[0].id}`}>
              Ver INE
            </a>
          ) : null}
          {client.status === "PENDIENTE" ? <ApproveButtons curp={client.curp} /> : null}
        </article>
      ))}
    </div>
  );
}

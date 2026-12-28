import { RegistrosBoard, type RegistroItem } from "@/components/RegistrosBoard";
import { formatMxDate, formatMxDateTime, toIsoDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

const ESTADOS = ["PENDIENTE", "APROBADO", "RECHAZADO"] as const;
type EstadoRegistro = (typeof ESTADOS)[number];

function isEstadoRegistro(value: string | undefined): value is EstadoRegistro {
  return ESTADOS.includes(value as EstadoRegistro);
}

export default async function RegistrosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const estado = isEstadoRegistro(params.estado) ? params.estado : "PENDIENTE";
  const clients = await prisma.client.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      referral: true,
      ineDocuments: {
        select: { id: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const items: RegistroItem[] = clients.map((client) => ({
    curp: client.curp,
    fullName: client.fullName,
    status: client.status,
    birthDate: formatMxDate(toIsoDate(client.birthDate)),
    createdAt: formatMxDateTime(client.createdAt),
    phone: client.phone,
    clabe: client.clabe,
    referral: client.referral
      ? {
          referrerName: client.referral.referrerName,
          referrerPhone: client.referral.referrerPhone,
          verified: Boolean(client.referral.verifiedAt),
        }
      : null,
    ineId: client.ineDocuments[0]?.id ?? null,
  }));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-black">Registros</h1>
      <RegistrosBoard clients={items} initialEstado={estado} />
    </div>
  );
}

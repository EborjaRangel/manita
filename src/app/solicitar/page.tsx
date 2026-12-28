import { redirect } from "next/navigation";
import { LoanRequestForm } from "@/components/LoanRequestForm";
import { openPrincipalFor } from "@/lib/loan-service";
import { prisma } from "@/lib/prisma";
import { requireClient } from "@/lib/session";

export default async function SolicitarPage() {
  const session = await requireClient();
  if (!session.user.clientCurp) redirect("/registro");
  const client = await prisma.client.findUnique({ where: { curp: session.user.clientCurp } });
  if (!client) redirect("/registro");
  if (client.status !== "APROBADO") {
    return (
      <section className="card">
        <h1 className="text-2xl font-bold text-verde-oscuro">Registro en revisión</h1>
        <p className="mt-2 text-stone-600">
          Cuando el administrador confirme a tu referido, podrás solicitar un préstamo.
        </p>
      </section>
    );
  }
  if (!client.clabe) {
    return (
      <section className="card">
        <h1 className="text-2xl font-bold text-verde-oscuro">Falta tu CLABE</h1>
        <p className="mt-2 text-stone-600">
          Captura la CLABE donde se depositará el préstamo. El comprobante te llegará por WhatsApp.
        </p>
        <a className="btn mt-4 inline-flex" href="/mis-prestamos">
          Capturar CLABE
        </a>
      </section>
    );
  }
  const openPrincipal = await openPrincipalFor(client.curp);
  return <LoanRequestForm openPrincipal={openPrincipal} />;
}

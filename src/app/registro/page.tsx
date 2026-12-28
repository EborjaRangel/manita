import { redirect } from "next/navigation";
import { RegistroForm } from "@/components/RegistroForm";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export default async function RegistroPage() {
  const session = await requireSession();
  if (session.user.clientCurp) {
    const client = await prisma.client.findUnique({ where: { curp: session.user.clientCurp } });
    if (client) redirect("/mis-prestamos");
  }
  return <RegistroForm />;
}

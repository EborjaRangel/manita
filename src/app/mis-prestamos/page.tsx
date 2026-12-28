import { redirect } from "next/navigation";
import { ClientePrestamosPanel } from "@/components/ClientePrestamosPanel";
import { toClientePrestamosView } from "@/lib/cliente-prestamos";
import { refreshOverdueLoans } from "@/lib/loan-service";
import { prisma } from "@/lib/prisma";
import { requireClient } from "@/lib/session";

export default async function MisPrestamosPage() {
  const session = await requireClient();
  if (!session.user.clientCurp) redirect("/registro");
  await refreshOverdueLoans();

  const client = await prisma.client.findUnique({
    where: { curp: session.user.clientCurp },
    include: {
      loans: {
        orderBy: { requestedAt: "desc" },
        include: {
          installments: { orderBy: { number: "asc" } },
          penalty: true,
          payments: {
            orderBy: { paidAt: "desc" },
            include: {
              allocations: {
                include: {
                  installment: { select: { number: true, loanId: true } },
                  penalty: { select: { loanId: true } },
                },
              },
            },
          },
          disbursement: { select: { id: true, receiptMimeType: true } },
        },
      },
    },
  });
  if (!client) redirect("/registro");

  return <ClientePrestamosPanel client={toClientePrestamosView(client)} allowClabeEdit />;
}

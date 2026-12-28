import { HistoricoBoard, type HistoricoCliente } from "@/components/HistoricoBoard";
import { toClientePrestamosView } from "@/lib/cliente-prestamos";
import { refreshOverdueLoans } from "@/lib/loan-service";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function HistoricoPage() {
  await requireAdmin();
  await refreshOverdueLoans();

  const clients = await prisma.client.findMany({
    orderBy: { fullName: "asc" },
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

  const items: HistoricoCliente[] = clients.map((client) => ({
    ...toClientePrestamosView(client),
    fullName: client.fullName,
  }));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-black">Histórico</h1>
      <HistoricoBoard clients={items} />
    </div>
  );
}

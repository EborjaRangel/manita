import { formatMxDate, toIsoDate } from "@/lib/dates";
import { loanBalance } from "@/lib/loan-service";
import { formatLoanRef } from "@/lib/loan-number";
import { formatMxn, toNumber } from "@/lib/money";

type MoneyValue = { toString(): string };

export type ClientePrestamosLoanSource = {
  id: string;
  loanNumber: number | null;
  principal: MoneyValue;
  status: string;
  totalDue: MoneyValue;
  installments: Array<{
    id: string;
    number: number;
    amount: MoneyValue;
    paidAmount: MoneyValue;
    dueDate: Date;
    status: string;
  }>;
  penalty: { amount: MoneyValue; paidAmount: MoneyValue } | null;
  payments: Array<{
    id: string;
    amount: MoneyValue;
    paidAt: Date;
    status: string;
  }>;
  disbursement: { id: string; receiptMimeType: string | null } | null;
};

export type ClientePrestamosSource = {
  curp: string;
  status: string;
  clabe: string | null;
  loans: ClientePrestamosLoanSource[];
};

export type ClientePrestamosView = {
  curp: string;
  status: string;
  clabe: string | null;
  abiertos: Array<{
    id: string;
    title: string;
    balanceLabel: string;
    installments: string[];
    receiptHref: string | null;
    penaltyLabel: string | null;
  }>;
  pagos: Array<{ id: string; label: string }>;
  liquidados: Array<{ id: string; label: string }>;
};

export function toClientePrestamosView(client: ClientePrestamosSource): ClientePrestamosView {
  const abiertos = client.loans.filter((loan) => loan.status !== "LIQUIDADO" && loan.status !== "RECHAZADO");
  const liquidados = client.loans.filter((loan) => loan.status === "LIQUIDADO");
  const pagos = client.loans.flatMap((loan) => loan.payments);

  return {
    curp: client.curp,
    status: client.status,
    clabe: client.clabe,
    abiertos: abiertos.map((loan) => ({
      id: loan.id,
      title: `${loan.status === "ACTIVO" && loan.loanNumber ? `${formatLoanRef(loan.loanNumber)} · ` : ""}${formatMxn(loan.principal)} · ${loan.status}`,
      balanceLabel: formatMxn(loanBalance(loan)),
      installments: loan.installments.map(
        (item) =>
          `Pago ${item.number}: ${formatMxn(item.amount)} · ${formatMxDate(toIsoDate(item.dueDate))} · ${item.status}`,
      ),
      receiptHref: loan.disbursement?.receiptMimeType ? `/api/comprobante/${loan.disbursement.id}` : null,
      penaltyLabel: loan.penalty
        ? formatMxn(toNumber(loan.penalty.amount) - toNumber(loan.penalty.paidAmount))
        : null,
    })),
    pagos: pagos.map((pago) => ({
      id: pago.id,
      label: `${formatMxn(pago.amount)} · ${formatMxDate(toIsoDate(pago.paidAt))} · ${pago.status}`,
    })),
    liquidados: liquidados.map((loan) => ({
      id: loan.id,
      label: `${formatMxn(loan.principal)} · liquidado`,
    })),
  };
}

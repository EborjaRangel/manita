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
    allocations: Array<{
      amount: MoneyValue;
      installment: { number: number; loanId: string } | null;
      penalty: { loanId: string } | null;
    }>;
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
  pagos: Array<{ id: string; label: string; details: string[] }>;
  liquidados: Array<{ id: string; label: string }>;
};

export function toClientePrestamosView(client: ClientePrestamosSource): ClientePrestamosView {
  const abiertos = client.loans.filter((loan) => loan.status !== "LIQUIDADO" && loan.status !== "RECHAZADO");
  const liquidados = client.loans.filter((loan) => loan.status === "LIQUIDADO");
  const loanById = new Map(client.loans.map((loan) => [loan.id, loan]));
  const pagos = client.loans.flatMap((loan) =>
    loan.payments.map((pago) => ({ pago, loan })),
  );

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
    pagos: pagos.map(({ pago, loan }) => ({
      id: pago.id,
      label: `${formatMxn(pago.amount)} · ${formatMxDate(toIsoDate(pago.paidAt))} · ${pago.status}`,
      details: paymentDetails(pago, loan, loanById),
    })),
    liquidados: liquidados.map((loan) => ({
      id: loan.id,
      label: `${loan.loanNumber ? `${formatLoanRef(loan.loanNumber)} · ` : ""}${formatMxn(loan.principal)} · liquidado`,
    })),
  };
}

function loanRefLabel(loan: { loanNumber: number | null; principal: MoneyValue }) {
  return loan.loanNumber ? formatLoanRef(loan.loanNumber) : formatMxn(loan.principal);
}

function paymentDetails(
  pago: ClientePrestamosLoanSource["payments"][number],
  loan: ClientePrestamosLoanSource,
  loanById: Map<string, ClientePrestamosLoanSource>,
) {
  if (pago.status !== "CONCILIADO") {
    return [`Asignado a ${loanRefLabel(loan)}: ${formatMxn(pago.amount)}`];
  }

  const appliedByLoan = new Map<string, { loan: ClientePrestamosLoanSource; amount: number; parts: string[] }>();
  for (const allocation of pago.allocations) {
    const loanId = allocation.installment?.loanId ?? allocation.penalty?.loanId ?? loan.id;
    const target = loanById.get(loanId) ?? loan;
    const current = appliedByLoan.get(loanId) ?? { loan: target, amount: 0, parts: [] };
    const amount = toNumber(allocation.amount);
    current.amount = toNumber(current.amount + amount);
    if (allocation.penalty) current.parts.push(`Multa: ${formatMxn(amount)}`);
    if (allocation.installment) current.parts.push(`Pago ${allocation.installment.number}: ${formatMxn(amount)}`);
    appliedByLoan.set(loanId, current);
  }

  if (appliedByLoan.size === 0) {
    return [`Aplicado a ${loanRefLabel(loan)}: ${formatMxn(pago.amount)}`];
  }

  return [...appliedByLoan.values()].flatMap((item) => [
    `Aplicado a ${loanRefLabel(item.loan)}: ${formatMxn(item.amount)}`,
    ...item.parts,
  ]);
}

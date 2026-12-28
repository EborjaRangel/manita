import { addCalendarMonths, addDays, compareIso } from "@/lib/dates";
import { roundMoney } from "@/lib/money";

export const MIN_LOAN = 500;
export const MAX_LOAN = 2000;
export const MAX_OPEN_PRINCIPAL = 2000;
export const MONTHLY_RATE = 0.05;
export const PENALTY_RATE = 0.1;
export const MAX_TERM_MONTHS = 2;
export const MAX_INSTALLMENTS = 4;

export const OPEN_LOAN_STATUSES = ["SOLICITADO", "APROBADO", "ACTIVO", "VENCIDO"] as const;

export type QuoteInput = {
  principal: number;
  termMonths: number;
  installmentCount: number;
  startDate: string;
};

export type QuoteInstallment = {
  number: number;
  dueDate: string;
  amount: number;
};

export type LoanQuote = {
  principal: number;
  termMonths: number;
  installmentCount: number;
  monthlyRate: number;
  interestAmount: number;
  totalDue: number;
  dueDate: string;
  installments: QuoteInstallment[];
};

export function quoteLoan(input: QuoteInput): LoanQuote {
  const principal = roundMoney(input.principal);
  const termMonths = input.termMonths;
  const installmentCount = input.installmentCount;

  if (principal < MIN_LOAN || principal > MAX_LOAN) {
    throw new Error("El préstamo debe estar entre $500 y $2,000.");
  }
  if (termMonths < 1 || termMonths > MAX_TERM_MONTHS) {
    throw new Error("El plazo máximo es de 2 meses.");
  }
  if (installmentCount < 1 || installmentCount > MAX_INSTALLMENTS) {
    throw new Error("Puedes pagar en 1 a 4 pagos.");
  }

  const interestAmount = roundMoney(principal * MONTHLY_RATE * termMonths);
  const totalDue = roundMoney(principal + interestAmount);
  const dueDate = addCalendarMonths(input.startDate, termMonths);
  const installments = buildInstallments(input.startDate, dueDate, installmentCount, totalDue);

  return {
    principal,
    termMonths,
    installmentCount,
    monthlyRate: MONTHLY_RATE,
    interestAmount,
    totalDue,
    dueDate,
    installments,
  };
}

export function buildInstallments(
  startDate: string,
  dueDate: string,
  count: number,
  totalDue: number,
): QuoteInstallment[] {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${dueDate}T00:00:00.000Z`);
  const spanDays = Math.max(1, Math.round((end - start) / 86_400_000));
  const base = roundMoney(totalDue / count);
  const installments: QuoteInstallment[] = [];
  let allocated = 0;

  for (let index = 1; index <= count; index += 1) {
    const due =
      index === count
        ? dueDate
        : addDays(startDate, Math.round((spanDays * index) / count));
    const amount = index === count ? roundMoney(totalDue - allocated) : base;
    allocated = roundMoney(allocated + amount);
    if (compareIso(due, dueDate) > 0) {
      throw new Error("Ningún pago puede pasar de 2 meses.");
    }
    installments.push({ number: index, dueDate: due, amount });
  }

  return installments;
}

export function penaltyAmount(principal: number): number {
  return roundMoney(principal * PENALTY_RATE);
}

export function canRequestLoan(params: {
  principal: number;
  openPrincipal: number;
  hasOverdueInstallment: boolean;
}): { ok: true } | { ok: false; reason: string } {
  if (params.hasOverdueInstallment) {
    return { ok: false, reason: "Tienes un pago vencido. Regularízalo para pedir otro préstamo." };
  }
  if (params.principal < MIN_LOAN || params.principal > MAX_LOAN) {
    return { ok: false, reason: "El préstamo debe estar entre $500 y $2,000." };
  }
  if (roundMoney(params.openPrincipal + params.principal) > MAX_OPEN_PRINCIPAL) {
    return {
      ok: false,
      reason: "La suma de tus préstamos abiertos no puede pasar de $2,000.",
    };
  }
  return { ok: true };
}

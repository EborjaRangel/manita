import { addDays } from "@/lib/dates";
import { roundMoney, roundUpToFifty } from "@/lib/money";

export const MIN_LOAN = 500;
export const MAX_LOAN = 2000;
export const MAX_OPEN_PRINCIPAL = 2000;
export const MONTHLY_RATE = 0.08;
export const PENALTY_RATE = 0.1;
export const MAX_TERM_MONTHS = 2;
export const MAX_TERM_DAYS = 60;
export const DAYS_PER_MONTH = 30;
export const MAX_INSTALLMENTS = 4;

export const OPEN_LOAN_STATUSES = ["SOLICITADO", "APROBADO", "ACTIVO", "VENCIDO"] as const;

export type QuoteInput = {
  principal: number;
  termMonths?: number;
  termDays?: number;
  installmentCount: number;
  installmentDays?: number[];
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
  termDays: number;
  installmentCount: number;
  installmentDays: number[];
  monthlyRate: number;
  interestAmount: number;
  totalDue: number;
  dueDate: string;
  installments: QuoteInstallment[];
};

export function termMonthsFromDays(termDays: number): number {
  return termDays <= DAYS_PER_MONTH ? 1 : 2;
}

export function defaultInstallmentDays(termDays: number, count: number): number[] {
  const term = Math.min(MAX_TERM_DAYS, Math.max(count, Math.round(termDays)));
  const days: number[] = [];

  for (let index = 1; index <= count; index += 1) {
    const raw = Math.round((term * index) / count);
    const min = (days[index - 2] ?? 0) + 1;
    const max = term - (count - index);
    days.push(Math.min(max, Math.max(min, raw)));
  }

  days[count - 1] = term;
  return days;
}

export function quoteLoan(input: QuoteInput): LoanQuote {
  const principal = roundMoney(input.principal);
  const requestedDays = input.installmentDays?.length ? Math.max(...input.installmentDays) : undefined;
  const termDays =
    input.termDays ?? requestedDays ?? (input.termMonths ? input.termMonths * DAYS_PER_MONTH : DAYS_PER_MONTH);
  const termMonths = termMonthsFromDays(termDays);
  const installmentCount = input.installmentCount;

  if (principal < MIN_LOAN || principal > MAX_LOAN) {
    throw new Error("El préstamo debe estar entre $500 y $2,000.");
  }
  if (termDays < 1 || termDays > MAX_TERM_DAYS) {
    throw new Error("El plazo máximo es de 60 días naturales.");
  }
  if (installmentCount < 1 || installmentCount > MAX_INSTALLMENTS) {
    throw new Error("Puedes pagar en 1 a 4 pagos.");
  }
  if (termDays < installmentCount) {
    throw new Error("El plazo debe tener al menos un día por cada pago.");
  }

  const installmentDays = defaultInstallmentDays(termDays, installmentCount);

  const baseInterest = roundMoney(principal * MONTHLY_RATE * (termDays / DAYS_PER_MONTH));
  const baseTotal = roundMoney(principal + baseInterest);
  const dueDate = addDays(input.startDate, termDays);
  const installments = buildInstallments(input.startDate, installmentDays, baseTotal);
  const totalDue = roundMoney(installments.reduce((sum, item) => sum + item.amount, 0));
  const interestAmount = roundMoney(totalDue - principal);

  return {
    principal,
    termMonths,
    termDays,
    installmentCount,
    installmentDays,
    monthlyRate: MONTHLY_RATE,
    interestAmount,
    totalDue,
    dueDate,
    installments,
  };
}

export function buildInstallments(
  startDate: string,
  installmentDays: number[],
  totalDue: number,
): QuoteInstallment[] {
  const termDays = installmentDays.at(-1) ?? 0;
  const installments: QuoteInstallment[] = [];
  let allocated = 0;
  let previous = 0;

  installmentDays.forEach((day, index) => {
    if (!Number.isInteger(day) || day < 1 || day > MAX_TERM_DAYS || day <= previous) {
      throw new Error("Cada pago debe caer en un día posterior, entre 1 y 60.");
    }
    const periodDays = day - previous;
    previous = day;
    const rawAmount =
      index === installmentDays.length - 1
        ? roundMoney(totalDue - allocated)
        : roundMoney((totalDue * periodDays) / termDays);
    allocated = roundMoney(allocated + rawAmount);
    const amount = roundUpToFifty(rawAmount);
    installments.push({
      number: index + 1,
      dueDate: addDays(startDate, day),
      amount,
    });
  });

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

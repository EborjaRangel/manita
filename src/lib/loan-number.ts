export function formatLoanRef(loanNumber: number | null | undefined) {
  if (!loanNumber) return "";
  return `prestamo ${String(loanNumber).padStart(6, "0")}`;
}

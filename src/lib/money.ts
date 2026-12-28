export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundUpToFifty(value: number): number {
  const cents = Math.round((value + Number.EPSILON) * 100);
  const step = 5000;
  return (Math.ceil(cents / step) * step) / 100;
}

export function toNumber(value: { toString(): string } | number | string): number {
  return roundMoney(Number(value));
}

export function formatMxn(value: { toString(): string } | number | string): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(toNumber(value));
}

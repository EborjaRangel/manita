export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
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

export function digitsPhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(-10);
}

export function friendlyReminder(params: {
  name: string;
  amount: string;
  dueDate: string;
  accountHint?: string;
}): string {
  const account = params.accountHint
    ? ` Si te late, puedes depositar a ${params.accountHint}.`
    : " Si te late, puedes depositar a la cuenta que te compartimos.";
  return `Hola ${params.name}, te escribe Manita. Solo para recordarte con calma que tu pago de ${params.amount} queda para el ${params.dueDate}.${account} Cualquier duda, aquí estamos para echarte la mano.`;
}

export function depositReceiptMessage(params: {
  name: string;
  amount: string;
  clabe: string;
  reference: string;
}): string {
  return `Hola ${params.name}, te escribe Manita. Ya depositamos tu préstamo de ${params.amount} a tu CLABE ${params.clabe}. Referencia: ${params.reference}. Te envío el comprobante del depósito.`;
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/52${digitsPhone(phone)}?text=${encodeURIComponent(message)}`;
}

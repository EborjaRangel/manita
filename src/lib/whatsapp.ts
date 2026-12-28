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

export function whatsappApiConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export async function sendWhatsAppText(phone: string, message: string) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    throw new Error("WhatsApp API no configurada");
  }

  const response = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: `52${digitsPhone(phone)}`,
      type: "text",
      text: { body: message },
    }),
  });

  if (!response.ok) {
    throw new Error("No se pudo enviar el WhatsApp");
  }
}

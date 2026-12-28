import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { conciliatePayment } from "@/lib/loan-service";
import { parseIsoDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { paymentSchema } from "@/lib/validations";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const body = await request.json();
    if (body.action === "conciliar" && body.paymentId) {
      await conciliatePayment({ paymentId: body.paymentId, userId: session.user.id });
      return NextResponse.json({ ok: true });
    }
    const values = await paymentSchema.validate(body);
    const payment = await prisma.payment.create({
      data: {
        clientCurp: values.clientCurp,
        loanId: values.loanId,
        bankAccountId: values.bankAccountId,
        amount: values.amount,
        paidAt: parseIsoDate(values.paidAt),
        reference: values.reference,
        status: "PENDIENTE",
      },
    });
    await writeAudit({
      userId: session.user.id,
      action: "PAYMENT_REGISTER",
      entity: "payment",
      entityId: payment.id,
    });
    return NextResponse.json({ id: payment.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo registrar el pago";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

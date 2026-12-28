import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { requestLoan } from "@/lib/loan-service";
import { loanRequestSchema } from "@/lib/validations";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.clientCurp) {
    return NextResponse.json({ error: "Completa tu registro antes de solicitar." }, { status: 401 });
  }
  if (!rateLimit(`loan:${clientIp(request)}`, 8, 60_000)) {
    return NextResponse.json({ error: "Espera un momento antes de otra solicitud." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const values = await loanRequestSchema.validate(body);
    const result = await requestLoan({
      curp: session.user.clientCurp,
      principal: Number(values.principal),
      installmentCount: Number(values.installmentCount),
      termDays: Number(values.termDays),
      installmentDays: (values.installmentDays ?? []).map((day) => Number(day)),
      userId: session.user.id,
    });
    return NextResponse.json({ id: result.loan.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo crear la solicitud.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

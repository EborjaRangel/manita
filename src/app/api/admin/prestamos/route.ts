import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { disburseLoan } from "@/lib/loan-service";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const body = (await request.json()) as {
      loanId?: string;
      action?: "reject" | "disburse";
      bankAccountId?: string;
      reference?: string;
      reason?: string;
    };
    if (!body.loanId || !body.action) {
      return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
    }
    if (body.action === "reject") {
      await prisma.loan.update({
        where: { id: body.loanId },
        data: { status: "RECHAZADO", rejectionReason: body.reason ?? "Rechazado" },
      });
      await writeAudit({
        userId: session.user.id,
        action: "LOAN_REJECT",
        entity: "loan",
        entityId: body.loanId,
      });
    } else {
      await disburseLoan({
        loanId: body.loanId,
        bankAccountId: String(body.bankAccountId ?? ""),
        reference: String(body.reference ?? ""),
        userId: session.user.id,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo actualizar el préstamo";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

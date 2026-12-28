import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { id } = await context.params;
  const disbursement = await prisma.disbursement.findUnique({
    where: { id },
    include: { loan: true },
  });
  if (!disbursement?.receiptBytes || !disbursement.receiptMimeType) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }
  if (session.user.role !== "ADMIN" && session.user.clientCurp !== disbursement.loan.clientCurp) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  return new NextResponse(disbursement.receiptBytes, {
    headers: {
      "Content-Type": disbursement.receiptMimeType,
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
    },
  });
}

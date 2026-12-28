import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { disburseLoan } from "@/lib/loan-service";
import { formatMxn } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { depositReceiptMessage, whatsappLink } from "@/lib/whatsapp";

const RECEIPT_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const loanId = String(form.get("loanId") ?? "");
      const action = String(form.get("action") ?? "");
      if (!loanId || action !== "disburse") {
        return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
      }
      const receipt = form.get("receipt");
      if (!(receipt instanceof File) || receipt.size === 0) {
        return NextResponse.json({ error: "Sube el comprobante del depósito." }, { status: 400 });
      }
      if (receipt.size > 4_000_000) {
        return NextResponse.json({ error: "El comprobante no puede pasar de 4 MB." }, { status: 400 });
      }
      const mimeType = receipt.type || "application/octet-stream";
      if (!RECEIPT_TYPES.has(mimeType)) {
        return NextResponse.json({ error: "El comprobante debe ser imagen o PDF." }, { status: 400 });
      }
      const result = await disburseLoan({
        loanId,
        bankAccountId: String(form.get("bankAccountId") ?? ""),
        reference: String(form.get("reference") ?? ""),
        userId: session.user.id,
        receiptMimeType: mimeType,
        receiptBytes: new Uint8Array(await receipt.arrayBuffer()),
      });
      const message = depositReceiptMessage({
        name: result.clientName,
        amount: formatMxn(result.amount),
        clabe: result.clientClabe ?? "",
        reference: result.reference,
      });
      return NextResponse.json({
        ok: true,
        receiptUrl: `/api/comprobante/${result.disbursementId}`,
        whatsappUrl: whatsappLink(result.clientPhone, message),
      });
    }

    const body = (await request.json()) as {
      loanId?: string;
      action?: "reject" | "disburse";
      reason?: string;
    };
    if (!body.loanId || body.action !== "reject") {
      return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
    }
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
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo actualizar el préstamo";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

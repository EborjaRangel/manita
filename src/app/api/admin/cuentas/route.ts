import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { prisma } from "@/lib/prisma";
import { bankAccountSchema } from "@/lib/validations";
import { writeAudit } from "@/lib/audit";

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== "ADMIN") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  try {
    const values = await bankAccountSchema.validate(await request.json());
    const account = await prisma.bankAccount.create({
      data: {
        kind: values.kind as "DISPERSION" | "COBRO",
        alias: values.alias,
        bankName: values.bankName,
        holder: values.holder,
        clabe: values.clabe,
      },
    });
    await writeAudit({
      userId: session.user.id,
      action: "BANK_ACCOUNT_CREATE",
      entity: "bank_account",
      entityId: account.id,
    });
    return NextResponse.json({ id: account.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo guardar la cuenta";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { auth } from "@/lib/tab-session";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { id } = await context.params;
  const document = await prisma.ineDocument.findUnique({ where: { id } });
  if (!document) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (session.user.role !== "ADMIN" && session.user.clientCurp !== document.clientCurp) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  return new NextResponse(document.bytes, {
    headers: {
      "Content-Type": document.mimeType,
      "Cache-Control": "private, no-store",
    },
  });
}

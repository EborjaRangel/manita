import { NextResponse } from "next/server";
import { sendDayBeforeReminders } from "@/lib/cobranza";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const result = await sendDayBeforeReminders();
  return NextResponse.json(result, { status: result.ok ? 200 : 503 });
}

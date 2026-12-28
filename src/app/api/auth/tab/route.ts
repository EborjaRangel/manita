import { NextResponse } from "next/server";
import { readTabSession } from "@/lib/tab-session";

export async function GET() {
  const session = await readTabSession();
  if (!session) return NextResponse.json({ user: null });
  return NextResponse.json(session);
}

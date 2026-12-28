import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { readTabToken } from "@/lib/tab-token";

export const TAB_SESSION_HEADER = "x-manita-session";

export type TabSession = {
  user: {
    id: string;
    name: string | null;
    email: string | null;
    role: "ADMIN" | "CLIENT";
    clientCurp: string | null;
  };
};

export async function readTabSession(): Promise<TabSession | null> {
  const headerList = await headers();
  const token = headerList.get(TAB_SESSION_HEADER) ?? "";
  const payload = readTabToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({ where: { id: payload.id } });
  if (!user) return null;

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role === "ADMIN" ? "ADMIN" : "CLIENT",
      clientCurp: user.clientCurp,
    },
  };
}

export { readTabSession as auth };

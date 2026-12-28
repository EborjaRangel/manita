import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { readTabSession } from "@/lib/tab-session";

async function loginRedirect() {
  const path = (await headers()).get("x-manita-path") || "/";
  redirect(`/continuar?next=${encodeURIComponent(path)}`);
}

export async function requireSession() {
  const session = await readTabSession();
  if (!session?.user?.id) await loginRedirect();
  return session!;
}

export async function requireAdmin() {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") redirect("/");
  return session;
}

export async function requireClient() {
  const session = await requireSession();
  if (session.user.role === "ADMIN") redirect("/admin");
  return session;
}

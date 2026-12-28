import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { auth, isGoogleEnabled } from "@/lib/auth";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.role === "ADMIN") redirect("/admin");

  return (
    <div className="mx-auto max-w-md">
      <LoginForm googleEnabled={isGoogleEnabled()} />
    </div>
  );
}

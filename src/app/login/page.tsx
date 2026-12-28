import { LoginForm } from "@/components/LoginForm";
import { isDevLoginEnabled, isGoogleEnabled } from "@/lib/auth";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md">
      <LoginForm googleEnabled={isGoogleEnabled()} devLogin={isDevLoginEnabled()} />
    </div>
  );
}

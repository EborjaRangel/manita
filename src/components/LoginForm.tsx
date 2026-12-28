"use client";

import { signIn } from "next-auth/react";
import { FormEvent, useState } from "react";

export function LoginForm({
  googleEnabled,
  devLogin,
}: {
  googleEnabled: boolean;
  devLogin: boolean;
}) {
  const [email, setEmail] = useState("admin@manita.local");
  const [role, setRole] = useState("ADMIN");

  async function onDevLogin(event: FormEvent) {
    event.preventDefault();
    await signIn("dev-login", { email, role, callbackUrl: "/" });
  }

  return (
    <section className="card space-y-4">
      <h1 className="text-2xl font-bold text-verde-oscuro">Entrar a Manita</h1>
      <p className="text-sm text-stone-600">
        El acceso de producción es OAuth 2.0 con Google. Así cada persona entra con su propia cuenta.
      </p>
      {googleEnabled ? (
        <button type="button" className="btn w-full" onClick={() => signIn("google", { callbackUrl: "/" })}>
          Continuar con Google
        </button>
      ) : (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          Falta configurar AUTH_GOOGLE_ID y AUTH_GOOGLE_SECRET para el acceso con Google.
        </p>
      )}
      {devLogin ? (
        <form onSubmit={onDevLogin} className="space-y-3 border-t border-emerald-100 pt-4">
          <p className="text-sm font-medium">Acceso local de desarrollo</p>
          <input className="input" value={email} onChange={(event) => setEmail(event.target.value)} />
          <select className="input" value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="ADMIN">Administrador</option>
            <option value="CLIENT">Cliente</option>
          </select>
          <button type="submit" className="btn-secondary w-full">
            Entrar en local
          </button>
        </form>
      ) : null}
    </section>
  );
}

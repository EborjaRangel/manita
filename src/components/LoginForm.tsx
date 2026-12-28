"use client";

import { Form, Formik } from "formik";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/FormField";
import { useTabSession } from "@/components/TabSessionProvider";
import { installTabFetch, saveTabToken } from "@/lib/tab-session-client";
import { loginSchema } from "@/lib/validations";

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const { refresh } = useTabSession();
  const [error, setError] = useState("");

  return (
    <section className="card space-y-4">
      <h1 className="text-2xl font-bold text-black">Entrar</h1>
      <Formik
        initialValues={{ username: "", password: "" }}
        validationSchema={loginSchema}
        onSubmit={async (values) => {
          setError("");
          installTabFetch();
          const response = await fetch("/api/auth/entrar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: values.username.trim().toLowerCase(),
              password: values.password,
            }),
          });
          const data = (await response.json()) as {
            token?: string;
            role?: string;
            clientStatus?: string | null;
            error?: string;
          };
          if (!response.ok || !data.token) {
            setError(data.error ?? "Usuario o contraseña incorrectos.");
            return;
          }
          saveTabToken(data.token);
          await refresh();
          router.push(
            data.role === "ADMIN" ? "/admin" : data.clientStatus === "APROBADO" ? "/mis-prestamos" : "/",
          );
          router.refresh();
        }}
      >
        {({ isSubmitting }) => (
          <Form className="space-y-3">
            <FormField name="username" label="Usuario" />
            <FormField name="password" label="Contraseña" type="password" />
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <button type="submit" className="btn w-full" disabled={isSubmitting}>
              Entrar
            </button>
          </Form>
        )}
      </Formik>
      <Link href="/recuperar" className="block text-sm font-medium text-verde-oscuro">
        No recuerdo la contraseña
      </Link>
      {googleEnabled ? (
        <p className="text-sm text-stone-600">El acceso con Google no está disponible en esta pantalla.</p>
      ) : null}
      <p className="text-sm text-stone-600">
        ¿Aún no tienes cuenta?{" "}
        <Link href="/registro" className="font-medium text-verde-oscuro">
          Registrarse
        </Link>
      </p>
    </section>
  );
}

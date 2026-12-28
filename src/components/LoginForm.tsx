"use client";

import { Form, Formik } from "formik";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { FormField } from "@/components/FormField";
import { loginSchema } from "@/lib/validations";

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const [error, setError] = useState("");

  return (
    <section className="card space-y-4">
      <h1 className="text-2xl font-bold text-black">Entrar</h1>
      <Formik
        initialValues={{ username: "", password: "" }}
        validationSchema={loginSchema}
        onSubmit={async (values) => {
          setError("");
          const result = await signIn("credentials", {
            username: values.username.trim().toLowerCase(),
            password: values.password,
            redirect: false,
          });
          if (!result || result.error) {
            setError("Usuario o contraseña incorrectos.");
            return;
          }
          const session = await fetch("/api/auth/session").then((response) => response.json());
          window.location.href = session?.user?.role === "ADMIN" ? "/admin" : "/";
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
        <button type="button" className="btn-secondary w-full" onClick={() => signIn("google", { callbackUrl: "/" })}>
          Continuar con Google
        </button>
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

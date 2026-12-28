"use client";

import { Form, Formik } from "formik";
import Link from "next/link";
import { useState } from "react";
import { FormField } from "@/components/FormField";
import { resetSchema } from "@/lib/validations";

export function RecuperarForm() {
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  return (
    <section className="card space-y-4">
      <h1 className="text-2xl font-bold text-verde-oscuro">No recuerdo la contraseña</h1>
      <p className="text-sm text-stone-600">Escribe tu usuario y elige una contraseña nueva.</p>
      {done ? (
        <p className="text-sm text-verde-oscuro">{message}</p>
      ) : (
        <Formik
          initialValues={{ username: "", password: "", confirmPassword: "" }}
          validationSchema={resetSchema}
          onSubmit={async (values, helpers) => {
            setMessage("");
            const response = await fetch("/api/recuperar", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(values),
            });
            const data = (await response.json()) as { error?: string; ok?: boolean };
            if (!response.ok) {
              setMessage(data.error ?? "No se pudo cambiar la contraseña");
              helpers.setSubmitting(false);
              return;
            }
            setDone(true);
            setMessage("Listo. Ya puedes entrar con tu nueva contraseña.");
          }}
        >
          {({ isSubmitting }) => (
            <Form className="space-y-3">
              <FormField name="username" label="Usuario" />
              <FormField name="password" label="Nueva contraseña" type="password" />
              <FormField name="confirmPassword" label="Confirmar contraseña" type="password" />
              {message ? <p className="text-sm text-red-600">{message}</p> : null}
              <button type="submit" className="btn w-full" disabled={isSubmitting}>
                Guardar contraseña
              </button>
            </Form>
          )}
        </Formik>
      )}
      <Link href="/login" className="block text-sm font-medium text-verde-oscuro">
        Volver a entrar
      </Link>
    </section>
  );
}

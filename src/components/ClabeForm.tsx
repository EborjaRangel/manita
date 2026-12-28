"use client";

import { Form, Formik } from "formik";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/FormField";
import { clientClabeSchema } from "@/lib/validations";

export function ClabeForm({ currentClabe }: { currentClabe: string | null }) {
  const router = useRouter();
  const [message, setMessage] = useState("");

  return (
    <Formik
      initialValues={{ clabe: currentClabe ?? "" }}
      validationSchema={clientClabeSchema}
      onSubmit={async (values, helpers) => {
        setMessage("");
        const response = await fetch("/api/cliente", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clabe: values.clabe }),
        });
        const data = (await response.json()) as { error?: string };
        helpers.setSubmitting(false);
        if (!response.ok) {
          setMessage(data.error ?? "No se pudo guardar la CLABE");
          return;
        }
        setMessage("CLABE guardada. El depósito se hará a esa cuenta.");
        router.refresh();
      }}
    >
      {({ isSubmitting }) => (
        <Form className="card space-y-3">
          <h2 className="text-lg font-semibold">CLABE para el depósito</h2>
          <p className="text-sm text-stone-600">
            Aquí se depositará el préstamo. El comprobante te llegará por WhatsApp.
          </p>
          <FormField name="clabe" label="CLABE" maxLength={18} placeholder="18 dígitos" />
          <button type="submit" className="btn" disabled={isSubmitting}>
            Guardar CLABE
          </button>
          {message ? <p className="text-sm text-stone-700">{message}</p> : null}
        </Form>
      )}
    </Formik>
  );
}

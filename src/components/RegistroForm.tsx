"use client";

import { Form, Formik, type FormikProps } from "formik";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CameraGuide } from "@/components/CameraGuide";
import { FormField } from "@/components/FormField";
import { IneReadingStatus } from "@/components/IneReadingStatus";
import { birthDateFromCurp } from "@/lib/dates";
import {
  GLARE_MESSAGE,
  NOT_SHARP_MESSAGE,
  assessImageQuality,
  retakeReason,
} from "@/lib/ine/imageQuality";
import { INE_READ_FALLBACK_MESSAGE, INE_READ_RETRY_MESSAGE, NOT_INE_MESSAGE } from "@/lib/ine/messages";
import { registroSchema } from "@/lib/validations";
import { installTabFetch, saveTabToken } from "@/lib/tab-session-client";

type RegistroValues = {
  username: string;
  password: string;
  confirmPassword: string;
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  curp: string;
  birthDate: string;
  claveElector: string;
  seccion: string;
  phone: string;
  referrerName: string;
  referrerPhone: string;
  clabe: string;
};

const emptyValues: RegistroValues = {
  username: "",
  password: "",
  confirmPassword: "",
  nombre: "",
  apellidoPaterno: "",
  apellidoMaterno: "",
  curp: "",
  birthDate: "",
  claveElector: "",
  seccion: "",
  phone: "",
  referrerName: "",
  referrerPhone: "",
  clabe: "",
};

export function RegistroForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const formikRef = useRef<FormikProps<RegistroValues>>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [ineProof, setIneProof] = useState("");
  const [values, setValues] = useState<RegistroValues>(emptyValues);

  async function readFile(next: File) {
    setMessage("");
    const quality = await assessImageQuality(next);
    const reason = retakeReason(quality);
    if (reason === "glare") {
      setMessage(GLARE_MESSAGE);
      return;
    }
    if (reason === "blur") {
      setMessage(NOT_SHARP_MESSAGE);
      return;
    }
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setIneProof("");
    setBusy(true);
    try {
      const form = new FormData();
      form.set("ine", next);
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 30_000);
      let response: Response;
      try {
        response = await fetch("/api/ocr-ine", { method: "POST", body: form, signal: controller.signal });
      } finally {
        window.clearTimeout(timer);
      }
      const raw = await response.text();
      let data: {
        fields?: Partial<RegistroValues> & { birthDate?: string | null };
        error?: string;
        ineProof?: string;
      } = {};
      try {
        data = JSON.parse(raw) as typeof data;
      } catch {
        throw new Error(INE_READ_RETRY_MESSAGE);
      }
      if (!response.ok) {
        if (data.error === NOT_INE_MESSAGE) {
          setFile(null);
          setPreview("");
          if (fileRef.current) fileRef.current.value = "";
          setIneProof("");
          throw new Error(NOT_INE_MESSAGE);
        }
        setMessage(data.error ?? INE_READ_RETRY_MESSAGE);
        return;
      }
      const curp = data.fields?.curp ?? "";
      const current = formikRef.current?.values ?? values;
      setValues({
        ...current,
        nombre: data.fields?.nombre ?? "",
        apellidoPaterno: data.fields?.apellidoPaterno ?? "",
        apellidoMaterno: data.fields?.apellidoMaterno ?? "",
        curp,
        birthDate: data.fields?.birthDate ?? birthDateFromCurp(curp) ?? "",
        claveElector: data.fields?.claveElector ?? "",
        seccion: data.fields?.seccion ?? "",
      });
      setIneProof(data.ineProof ?? "");
      setMessage(
        data.fields?.curp
          ? "Revisa los datos leídos de tu INE y completa tu teléfono y referido."
          : INE_READ_FALLBACK_MESSAGE,
      );
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === "AbortError";
      setMessage(timedOut ? INE_READ_RETRY_MESSAGE : error instanceof Error ? error.message : INE_READ_RETRY_MESSAGE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <h1 className="text-2xl font-bold text-verde-oscuro">Registro</h1>
        <p className="text-sm text-stone-600">
          Empieza con tu usuario y contraseña. Después sube tu INE, la CLABE donde se depositará el préstamo y los datos de quien te refirió. El comprobante del depósito te llegará por WhatsApp.
        </p>
      </section>

      <Formik
        innerRef={formikRef}
        enableReinitialize
        initialValues={values}
        validationSchema={registroSchema}
        onSubmit={async (formValues, helpers) => {
          try {
            if (!file) {
              setMessage("Primero sube la foto de tu INE.");
              return;
            }
            setMessage("Enviando tu registro...");
            const form = new FormData();
            Object.entries(formValues).forEach(([key, value]) => form.set(key, value));
            form.set("ine", file);
            if (ineProof) form.set("ineProof", ineProof);
            const controller = new AbortController();
            const timer = window.setTimeout(() => controller.abort(), 25_000);
            let response: Response;
            try {
              response = await fetch("/api/registro", { method: "POST", body: form, signal: controller.signal });
            } finally {
              window.clearTimeout(timer);
            }
            const raw = await response.text();
            let data: { error?: string } = {};
            try {
              data = JSON.parse(raw) as { error?: string };
            } catch {
              throw new Error("No se pudo guardar el registro. Intenta de nuevo.");
            }
            if (!response.ok) {
              setMessage(data.error ?? "No se pudo guardar el registro");
              return;
            }
            installTabFetch();
            const loginResponse = await fetch("/api/auth/entrar", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                username: formValues.username.trim().toLowerCase(),
                password: formValues.password,
              }),
            });
            const loginData = (await loginResponse.json()) as { token?: string };
            if (!loginResponse.ok || !loginData.token) {
              setMessage("Tu cuenta quedó creada. Entra con tu usuario y contraseña.");
              router.push("/login");
              return;
            }
            saveTabToken(loginData.token);
            router.push("/mis-prestamos");
            router.refresh();
          } catch (error) {
            const timedOut = error instanceof DOMException && error.name === "AbortError";
            setMessage(
              timedOut
                ? "El registro tardó demasiado. Intenta de nuevo. Si ya se guardó, entra con tu usuario."
                : "No se pudo guardar el registro. Intenta de nuevo.",
            );
          } finally {
            helpers.setSubmitting(false);
          }
        }}
      >
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <div className="card grid gap-4 md:grid-cols-2">
              <FormField name="username" label="Usuario" />
              <FormField name="password" label="Contraseña" type="password" />
              <FormField name="confirmPassword" label="Confirmar contraseña" type="password" />
            </div>

            <section className="card space-y-3">
              <h2 className="text-xl font-bold text-verde-oscuro">Registro con INE</h2>
              <p className="text-sm text-stone-600">
                Toma una foto nítida del frente de tu INE. Manita lee nombre, CURP y fecha de nacimiento.
              </p>
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn" onClick={() => setCameraOpen(true)} disabled={busy}>
                  Tomar foto
                </button>
                <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
                  Subir imagen
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    const next = event.target.files?.[0];
                    if (next) void readFile(next);
                  }}
                />
              </div>
              {preview ? <img src={preview} alt="Vista previa de la INE" className="max-h-56 rounded-xl" /> : null}
              <IneReadingStatus active={busy} />
              {message ? (
                <p
                  className={`text-sm ${
                    message === NOT_INE_MESSAGE || message.startsWith("No se pudo") || message.startsWith("Primero")
                      ? "font-medium text-red-600"
                      : "text-stone-700"
                  }`}
                >
                  {message}
                </p>
              ) : null}
            </section>

            <div className="card grid gap-4 md:grid-cols-2">
              <FormField name="nombre" label="Nombre" uppercase />
              <FormField name="apellidoPaterno" label="Apellido paterno" uppercase />
              <FormField name="apellidoMaterno" label="Apellido materno" uppercase />
              <FormField name="curp" label="CURP" uppercase maxLength={18} />
              <FormField name="birthDate" label="Fecha de nacimiento" type="date" />
              <FormField name="claveElector" label="Clave de elector" uppercase maxLength={18} />
              <FormField name="seccion" label="Sección" maxLength={4} />
              <FormField name="phone" label="Tu teléfono" maxLength={10} />
              <FormField name="referrerName" label="Nombre de quien te refirió" />
              <FormField name="referrerPhone" label="Teléfono de quien te refirió" maxLength={10} />
              <FormField name="clabe" label="CLABE para el depósito" maxLength={18} placeholder="18 dígitos" />
              <div className="md:col-span-2 space-y-2">
                {message ? (
                  <p
                    className={`text-sm ${
                      message === NOT_INE_MESSAGE || message.startsWith("No se pudo") || message.startsWith("Primero")
                        ? "font-medium text-red-600"
                        : "text-stone-700"
                    }`}
                  >
                    {message}
                  </p>
                ) : null}
                <button type="submit" className="btn" disabled={isSubmitting || busy}>
                  {isSubmitting ? "Enviando registro..." : "Enviar registro"}
                </button>
              </div>
            </div>
          </Form>
        )}
      </Formik>

      {cameraOpen ? (
        <CameraGuide
          onCapture={(captured) => {
            setCameraOpen(false);
            void readFile(captured);
          }}
          onClose={() => setCameraOpen(false)}
        />
      ) : null}
    </div>
  );
}

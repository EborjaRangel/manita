"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RegistroDatos, type RegistroDatosValues } from "@/components/RegistroDatos";
import { RegistroForm } from "@/components/RegistroForm";
import { useTabSession } from "@/components/TabSessionProvider";

export function RegistroGate() {
  const router = useRouter();
  const { user, ready } = useTabSession();
  const [data, setData] = useState<RegistroDatosValues | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (user?.role === "ADMIN") {
      router.replace("/admin");
      return;
    }
    if (user?.role !== "CLIENT") return;

    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      const response = await fetch("/api/cliente");
      const payload = (await response.json()) as RegistroDatosValues & { error?: string };
      if (cancelled) return;
      if (!response.ok) {
        setError(payload.error ?? "No se pudieron cargar tus datos.");
        return;
      }
      setData(payload);
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, router, user]);

  if (!ready || user?.role === "ADMIN" || (user?.role === "CLIENT" && !data && !error)) {
    return <p className="text-sm text-stone-600">Cargando tu registro...</p>;
  }

  if (user?.role === "CLIENT") {
    if (error) return <p className="text-sm font-medium text-red-600">{error}</p>;
    if (data) return <RegistroDatos data={data} />;
  }

  return <RegistroForm />;
}

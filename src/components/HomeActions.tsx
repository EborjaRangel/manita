"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTabSession } from "@/components/TabSessionProvider";

export function HomeActions() {
  const router = useRouter();
  const { user, ready } = useTabSession();

  useEffect(() => {
    if (ready && user?.role === "CLIENT" && user.clientStatus === "APROBADO") {
      router.replace("/mis-prestamos");
    }
  }, [ready, router, user]);

  if (!ready) {
    return (
      <Link href="/privacidad" className="btn-secondary">
        Cómo cuidamos tus datos
      </Link>
    );
  }

  return (
    <>
      {user ? (
        <Link href={user.role === "ADMIN" ? "/admin" : "/solicitar"} className="btn">
          Continuar
        </Link>
      ) : (
        <>
          <Link href="/registro" className="btn">
            Registrarse
          </Link>
          <Link href="/login" className="btn-secondary">
            Entrar
          </Link>
        </>
      )}
      <Link href="/privacidad" className="btn-secondary">
        Cómo cuidamos tus datos
      </Link>
    </>
  );
}

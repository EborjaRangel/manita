"use client";

import Link from "next/link";
import { useTabSession } from "@/components/TabSessionProvider";

export function HomeActions() {
  const { user, ready } = useTabSession();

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

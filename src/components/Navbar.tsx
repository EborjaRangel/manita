"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ManitaLogo } from "@/components/ManitaLogo";
import { useTabSession } from "@/components/TabSessionProvider";

const publicLinks = [
  { href: "/", label: "Inicio" },
  { href: "/registro", label: "Registrarse" },
  { href: "/login", label: "Entrar" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useTabSession();
  const [open, setOpen] = useState(false);
  const role = user?.role;
  const approvedClient = role === "CLIENT" && user?.clientStatus === "APROBADO";
  const greetingName =
    role === "ADMIN" ? user?.name?.trim() || "admin" : approvedClient ? user?.clientNombre : null;
  const brandHref = role === "ADMIN" ? "/admin" : approvedClient ? "/mis-prestamos" : "/";

  const links =
    role === "ADMIN"
      ? [
          { href: "/admin", label: "Panel" },
          { href: "/admin/registros", label: "Registros" },
          { href: "/admin/prestamos", label: "Préstamos" },
          { href: "/admin/vencimientos", label: "Vencimientos" },
          { href: "/admin/cobranza", label: "Cobranza" },
          { href: "/admin/conciliacion", label: "Conciliación" },
          { href: "/admin/cuentas", label: "Cuentas" },
          { href: "/admin/cartera", label: "Cartera" },
          { href: "/admin/historico", label: "Histórico" },
        ]
      : role === "CLIENT"
        ? [
            ...(approvedClient ? [] : [{ href: "/", label: "Inicio" }]),
            { href: "/registro", label: "Registro" },
            { href: "/solicitar", label: "Solicitar" },
            { href: "/mis-prestamos", label: "Mis préstamos" },
          ]
        : publicLinks;

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-4">
          <Link href={brandHref} className="flex shrink-0 items-center" aria-label="Manita">
            <ManitaLogo />
          </Link>
          {greetingName ? (
            <p className="truncate border-l border-emerald-200 pl-3 text-sm font-semibold text-verde-oscuro md:text-base">
              Hola, {greetingName}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="rounded-lg border border-emerald-200 px-3 py-2 text-sm md:hidden"
          onClick={() => setOpen((value) => !value)}
        >
          Menú
        </button>
        <nav className="hidden items-center gap-3 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium ${pathname === link.href ? "text-black" : "text-stone-700"}`}
            >
              {link.label}
            </Link>
          ))}
          {user ? (
            <button type="button" className="btn-secondary" onClick={logout}>
              Salir
            </button>
          ) : null}
        </nav>
      </div>
      {open ? (
        <nav className="flex flex-col gap-2 border-t border-emerald-100 px-4 py-3 md:hidden">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="py-1 text-sm text-black" onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          {user ? (
            <button type="button" className="btn-secondary" onClick={logout}>
              Salir
            </button>
          ) : null}
        </nav>
      ) : null}
    </header>
  );
}

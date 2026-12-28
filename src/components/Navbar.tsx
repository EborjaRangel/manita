"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";

const publicLinks = [
  { href: "/", label: "Inicio" },
  { href: "/registro", label: "Registrarse" },
  { href: "/login", label: "Entrar" },
];

export function Navbar() {
  const pathname = usePathname();
  const { data } = useSession();
  const [open, setOpen] = useState(false);
  const role = data?.user?.role;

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
        ]
      : role === "CLIENT"
        ? [
            { href: "/", label: "Inicio" },
            { href: "/registro", label: "Registro" },
            { href: "/solicitar", label: "Solicitar" },
            { href: "/mis-prestamos", label: "Mis préstamos" },
          ]
        : publicLinks;

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-verde text-sm font-bold text-white">
            M
          </span>
          <span className="text-lg font-bold text-verde-oscuro">Manita</span>
        </Link>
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
          {data?.user ? (
            <button type="button" className="btn-secondary" onClick={() => signOut({ callbackUrl: "/" })}>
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
          {data?.user ? (
            <button type="button" className="btn-secondary" onClick={() => signOut({ callbackUrl: "/" })}>
              Salir
            </button>
          ) : null}
        </nav>
      ) : null}
    </header>
  );
}

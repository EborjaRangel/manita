import Link from "next/link";
import { auth } from "@/lib/auth";

export default async function HomePage() {
  const session = await auth();

  return (
    <div className="space-y-8">
      <section className="card bg-gradient-to-br from-white to-emerald-50">
        <p className="text-sm font-semibold uppercase tracking-wide text-verde">Échame una manita</p>
        <h1 className="mt-2 text-3xl font-bold text-black md:text-4xl">
          Préstamos claros, entre conocidos
        </h1>
        <p className="mt-3 max-w-2xl text-stone-600">
          Manita presta de $500 a $2,000, con tasa de 8% mensual, plazo máximo de 2 meses y trato
          cercano. Solo entran personas referidas o conocidas.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {session?.user ? (
            <Link href={session.user.role === "ADMIN" ? "/admin" : "/solicitar"} className="btn">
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
        </div>
      </section>
    </div>
  );
}

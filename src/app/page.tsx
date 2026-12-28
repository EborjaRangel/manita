import Link from "next/link";
import { auth } from "@/lib/auth";

export default async function HomePage() {
  const session = await auth();

  return (
    <div className="space-y-8">
      <section className="card bg-gradient-to-br from-white to-emerald-50">
        <p className="text-sm font-semibold uppercase tracking-wide text-verde">Échame una manita</p>
        <h1 className="mt-2 text-3xl font-bold text-verde-oscuro md:text-4xl">
          Préstamos claros, entre conocidos
        </h1>
        <p className="mt-3 max-w-2xl text-stone-600">
          Manita presta de $500 a $2,000, con tasa de 5% mensual, plazo máximo de 2 meses y trato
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
      <section className="grid gap-4 md:grid-cols-3">
        <article className="card">
          <h2 className="font-semibold text-verde-oscuro">Tope de $2,000</h2>
          <p className="mt-2 text-sm text-stone-600">
            Puedes tener varios préstamos abiertos si la suma no pasa de $2,000 y no tienes pagos vencidos.
          </p>
        </article>
        <article className="card">
          <h2 className="font-semibold text-verde-oscuro">5% mensual</h2>
          <p className="mt-2 text-sm text-stone-600">
            Un mes cuesta 5% y dos meses 10%. Todos los días cuentan, también sábado y domingo.
          </p>
        </article>
        <article className="card">
          <h2 className="font-semibold text-verde-oscuro">Cobranza amable</h2>
          <p className="mt-2 text-sm text-stone-600">
            Te avisamos por WhatsApp cuando se acerca tu pago, con un mensaje claro y respetuoso.
          </p>
        </article>
      </section>
    </div>
  );
}

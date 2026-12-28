import { HomeActions } from "@/components/HomeActions";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="card bg-gradient-to-br from-white to-emerald-50">
        <p className="text-sm font-semibold uppercase tracking-wide text-verde">Échame una manita</p>
        <h1 className="mt-2 text-3xl font-bold text-black md:text-4xl">
          Préstamos claros, entre conocidos
        </h1>
        <p className="mt-3 max-w-2xl text-stone-600">
          Manita te presta desde 500 pesos, con tasa de 8% mensual, plazo máximo de 2 meses y trato
          cercano. Solo entran personas referidas o conocidas. No checamos buró, tu palabra y quien
          te refiere aquí sí cuenta.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <HomeActions />
        </div>
      </section>
    </div>
  );
}

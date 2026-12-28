import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-emerald-100 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-stone-600 md:flex-row md:items-center md:justify-between">
        <p>Manita · Échame una manita. Préstamos entre conocidos.</p>
        <div className="flex gap-4">
          <Link href="/privacidad" className="text-verde-oscuro">
            Aviso de privacidad
          </Link>
          <span>WhatsApp de cobranza amable</span>
        </div>
      </div>
    </footer>
  );
}

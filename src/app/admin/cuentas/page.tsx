import { BankAccountForm } from "@/components/AdminActions";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function CuentasPage() {
  await requireAdmin();
  const accounts = await prisma.bankAccount.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-verde-oscuro">Cuentas bancarias</h1>
      <BankAccountForm />
      {accounts.map((account) => (
        <article key={account.id} className="card">
          <p className="font-semibold">
            {account.alias} · {account.kind}
          </p>
          <p className="text-sm text-stone-600">
            {account.bankName} · {account.holder} · CLABE {account.clabe}
          </p>
        </article>
      ))}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export function ApproveButtons({ curp }: { curp: string }) {
  const router = useRouter();
  async function send(action: "approve" | "reject" | "known") {
    await fetch("/api/admin/registros", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ curp, action }),
    });
    router.refresh();
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn" onClick={() => send("approve")}>
        Aprobar referido
      </button>
      <button type="button" className="btn-secondary" onClick={() => send("known")}>
        Lo conozco
      </button>
      <button type="button" className="btn-secondary" onClick={() => send("reject")}>
        Rechazar
      </button>
    </div>
  );
}

export function DisburseForm({
  loanId,
  accounts,
}: {
  loanId: string;
  accounts: Array<{ id: string; alias: string }>;
}) {
  const router = useRouter();
  const [bankAccountId, setBankAccountId] = useState(accounts[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/admin/prestamos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ loanId, action: "disburse", bankAccountId, reference }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error ?? "No se pudo dispersar");
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 grid gap-2 md:grid-cols-3">
      <select className="input" value={bankAccountId} onChange={(event) => setBankAccountId(event.target.value)}>
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.alias}
          </option>
        ))}
      </select>
      <input
        className="input"
        placeholder="Referencia de envío"
        value={reference}
        onChange={(event) => setReference(event.target.value)}
      />
      <button type="submit" className="btn">
        Dispersar
      </button>
      {error ? <p className="text-sm text-red-600 md:col-span-3">{error}</p> : null}
    </form>
  );
}

export function BankAccountForm() {
  const router = useRouter();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await fetch("/api/admin/cuentas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form.entries())),
    });
    event.currentTarget.reset();
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="card grid gap-3 md:grid-cols-2">
      <select name="kind" className="input">
        <option value="DISPERSION">Dispersión</option>
        <option value="COBRO">Cobro</option>
      </select>
      <input name="alias" className="input" placeholder="Alias" required />
      <input name="bankName" className="input" placeholder="Banco" required />
      <input name="holder" className="input" placeholder="Titular" required />
      <input name="clabe" className="input" placeholder="CLABE 18 dígitos" required maxLength={18} />
      <button type="submit" className="btn">
        Guardar cuenta
      </button>
    </form>
  );
}

export function PaymentForm({
  loans,
  accounts,
}: {
  loans: Array<{ id: string; label: string; curp: string }>;
  accounts: Array<{ id: string; alias: string }>;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const loanId = String(form.get("loanId") ?? "");
    const loan = loans.find((item) => item.id === loanId);
    const response = await fetch("/api/admin/pagos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientCurp: loan?.curp,
        loanId,
        bankAccountId: form.get("bankAccountId"),
        amount: Number(form.get("amount")),
        paidAt: form.get("paidAt"),
        reference: form.get("reference"),
      }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error ?? "No se pudo registrar");
      return;
    }
    event.currentTarget.reset();
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="card grid gap-3 md:grid-cols-2">
      <select name="loanId" className="input" required>
        {loans.map((loan) => (
          <option key={loan.id} value={loan.id}>
            {loan.label}
          </option>
        ))}
      </select>
      <select name="bankAccountId" className="input" required>
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.alias}
          </option>
        ))}
      </select>
      <input name="amount" type="number" step="0.01" className="input" placeholder="Monto" required />
      <input name="paidAt" type="date" className="input" required />
      <input name="reference" className="input" placeholder="Referencia" required />
      <button type="submit" className="btn">
        Registrar depósito
      </button>
      {error ? <p className="text-sm text-red-600 md:col-span-2">{error}</p> : null}
    </form>
  );
}

export function ConciliateButton({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        await fetch("/api/admin/pagos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "conciliar", paymentId }),
        });
        router.refresh();
      }}
    >
      Conciliar
    </button>
  );
}

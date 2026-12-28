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
  clabe,
  accounts,
}: {
  loanId: string;
  clabe: string | null;
  accounts: Array<{ id: string; alias: string }>;
}) {
  const router = useRouter();
  const [bankAccountId, setBankAccountId] = useState(accounts[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ whatsappUrl: string; receiptUrl: string } | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!receipt) {
      setError("Sube el comprobante del depósito.");
      return;
    }
    const form = new FormData();
    form.set("loanId", loanId);
    form.set("action", "disburse");
    form.set("bankAccountId", bankAccountId);
    form.set("reference", reference);
    form.set("receipt", receipt);
    const response = await fetch("/api/admin/prestamos", {
      method: "POST",
      body: form,
    });
    const data = (await response.json()) as { error?: string; whatsappUrl?: string; receiptUrl?: string };
    if (!response.ok || !data.whatsappUrl || !data.receiptUrl) {
      setError(data.error ?? "No se pudo dispersar");
      return;
    }
    setSent({ whatsappUrl: data.whatsappUrl, receiptUrl: data.receiptUrl });
  }

  if (!clabe) {
    return <p className="mt-3 text-sm text-red-600">Este registro no tiene CLABE. No se puede depositar.</p>;
  }

  if (sent) {
    return (
      <div className="mt-3 space-y-2">
        <p className="text-sm text-verde-oscuro">Depósito registrado. Envía el comprobante por WhatsApp.</p>
        <div className="flex flex-wrap gap-2">
          <a className="btn" href={sent.whatsappUrl} target="_blank" rel="noreferrer">
            Enviar comprobante por WhatsApp
          </a>
          <a className="btn-secondary" href={sent.receiptUrl} target="_blank" rel="noreferrer">
            Ver comprobante
          </a>
          <button type="button" className="btn-secondary" onClick={() => router.refresh()}>
            Listo
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 grid gap-2 md:grid-cols-2">
      <p className="text-sm text-stone-600 md:col-span-2">Depositar a CLABE {clabe}</p>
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
        required
      />
      <input
        className="input"
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={(event) => setReceipt(event.target.files?.[0] ?? null)}
        required
      />
      <button type="submit" className="btn">
        Dispersar
      </button>
      {error ? <p className="text-sm text-red-600 md:col-span-2">{error}</p> : null}
    </form>
  );
}

export function BankAccountForm() {
  const router = useRouter();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await fetch("/api/admin/cuentas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form.entries())),
    });
    formElement.reset();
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
  const [message, setMessage] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setError("");
    setMessage("");
    try {
      const form = new FormData(formElement);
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
      formElement.reset();
      setMessage("Depósito registrado. Queda pendiente de conciliar.");
      router.refresh();
    } catch {
      setError("No se pudo registrar");
    }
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
      {message ? <p className="text-sm text-verde-oscuro md:col-span-2">{message}</p> : null}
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

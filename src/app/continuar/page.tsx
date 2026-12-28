"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { installTabFetch, readTabToken, safeNextPath } from "@/lib/tab-session-client";

function ContinuarInner() {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    installTabFetch();
    const next = safeNextPath(params.get("next"));
    if (!readTabToken()) {
      router.replace("/login");
      return;
    }
    router.replace(next);
  }, [params, router]);

  return <p className="text-sm text-stone-600">Cargando tu sesión...</p>;
}

export default function ContinuarPage() {
  return (
    <Suspense fallback={<p className="text-sm text-stone-600">Cargando tu sesión...</p>}>
      <ContinuarInner />
    </Suspense>
  );
}

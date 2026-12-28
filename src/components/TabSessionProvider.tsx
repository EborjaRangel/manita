"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { clearTabToken, installTabFetch, readTabToken } from "@/lib/tab-session-client";

export type TabUser = {
  id: string;
  name: string | null;
  role: "ADMIN" | "CLIENT";
  clientCurp: string | null;
  clientNombre: string | null;
  clientStatus: "PENDIENTE" | "APROBADO" | "RECHAZADO" | null;
};

type TabSessionContextValue = {
  user: TabUser | null;
  ready: boolean;
  refresh: () => Promise<void>;
  logout: () => void;
};

const TabSessionContext = createContext<TabSessionContextValue>({
  user: null,
  ready: false,
  refresh: async () => undefined,
  logout: () => undefined,
});

installTabFetch();

export function TabSessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<TabUser | null>(null);
  const [ready, setReady] = useState(false);

  async function refresh() {
    installTabFetch();
    if (!readTabToken()) {
      setUser(null);
      setReady(true);
      return;
    }
    const response = await fetch("/api/auth/tab");
    const data = (await response.json()) as { user?: TabUser | null };
    setUser(data.user ?? null);
    setReady(true);
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      installTabFetch();
      if (!readTabToken()) {
        if (!cancelled) {
          setUser(null);
          setReady(true);
        }
        return;
      }
      const response = await fetch("/api/auth/tab");
      const data = (await response.json()) as { user?: TabUser | null };
      if (!cancelled) {
        setUser(data.user ?? null);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<TabSessionContextValue>(
    () => ({
      user,
      ready,
      refresh,
      logout: () => {
        clearTabToken();
        setUser(null);
        router.push("/");
        router.refresh();
      },
    }),
    [user, ready, router],
  );

  return <TabSessionContext.Provider value={value}>{children}</TabSessionContext.Provider>;
}

export function useTabSession() {
  return useContext(TabSessionContext);
}

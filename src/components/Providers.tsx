"use client";

import { TabSessionProvider } from "@/components/TabSessionProvider";
import { installTabFetch } from "@/lib/tab-session-client";

installTabFetch();

export function Providers({ children }: { children: React.ReactNode }) {
  return <TabSessionProvider>{children}</TabSessionProvider>;
}

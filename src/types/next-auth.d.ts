import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: "ADMIN" | "CLIENT";
      clientCurp?: string | null;
    };
  }

  interface User {
    role?: "ADMIN" | "CLIENT";
    clientCurp?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: "ADMIN" | "CLIENT";
    clientCurp?: string | null;
  }
}

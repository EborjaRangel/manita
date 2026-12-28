import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
const devLogin = process.env.AUTH_DEV_LOGIN === "true" && process.env.NODE_ENV !== "production";

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    ...(googleEnabled
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
          }),
        ]
      : []),
    ...(devLogin
      ? [
          Credentials({
            id: "dev-login",
            name: "Acceso local",
            credentials: {
              email: { label: "Correo", type: "email" },
              role: { label: "Rol", type: "text" },
            },
            authorize: async (credentials) => {
              const email = String(credentials?.email ?? "")
                .trim()
                .toLowerCase();
              const role = String(credentials?.role ?? "CLIENT") === "ADMIN" ? "ADMIN" : "CLIENT";
              if (!email) return null;

              const adminEmail = (process.env.ADMIN_EMAIL ?? "").toLowerCase();
              const resolvedRole = email === adminEmail ? "ADMIN" : role;

              const user = await prisma.user.upsert({
                where: { email },
                update: { role: resolvedRole },
                create: {
                  email,
                  name: resolvedRole === "ADMIN" ? "Administrador Manita" : "Cliente Manita",
                  role: resolvedRole,
                },
              });

              return {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                clientCurp: user.clientCurp,
              };
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.email) {
        const email = user.email.toLowerCase();
        const adminEmail = (process.env.ADMIN_EMAIL ?? "").toLowerCase();
        await prisma.user.upsert({
          where: { email },
          update: {
            name: user.name,
            image: user.image,
            role: email === adminEmail ? "ADMIN" : undefined,
          },
          create: {
            email,
            name: user.name,
            image: user.image,
            role: email === adminEmail ? "ADMIN" : "CLIENT",
          },
        });
      }
      return true;
    },
    async jwt({ token, user }) {
      const email = (user?.email ?? token.email)?.toLowerCase();
      if (email) {
        const dbUser = await prisma.user.findUnique({ where: { email } });
        if (dbUser) {
          token.id = dbUser.id;
          token.role = dbUser.role;
          token.clientCurp = dbUser.clientCurp;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? "");
        session.user.role = token.role === "ADMIN" ? "ADMIN" : "CLIENT";
        session.user.clientCurp = typeof token.clientCurp === "string" ? token.clientCurp : null;
      }
      return session;
    },
  },
});

export function isGoogleEnabled() {
  return googleEnabled;
}

export function isDevLoginEnabled() {
  return devLogin;
}

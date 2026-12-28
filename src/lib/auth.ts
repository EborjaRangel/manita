import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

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
    Credentials({
      id: "credentials",
      name: "Usuario y contraseña",
      credentials: {
        username: { label: "Usuario", type: "text" },
        password: { label: "Contraseña", type: "password" },
      },
      authorize: async (credentials) => {
        const username = String(credentials?.username ?? "")
          .trim()
          .toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!username || !password) return null;

        const user = await prisma.user.findUnique({ where: { username } });
        if (!user?.passwordHash) return null;
        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          clientCurp: user.clientCurp,
        };
      },
    }),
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
      if (user?.id) token.id = user.id;
      const dbUser = token.id
        ? await prisma.user.findUnique({ where: { id: String(token.id) } })
        : token.email
          ? await prisma.user.findUnique({ where: { email: token.email.toLowerCase() } })
          : null;
      if (dbUser) {
        token.id = dbUser.id;
        token.role = dbUser.role;
        token.clientCurp = dbUser.clientCurp;
        token.email = dbUser.email;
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

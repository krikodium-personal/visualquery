import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const cookieDomain = process.env.AUTH_COOKIE_DOMAIN;
function cookieOptions(httpOnly: boolean) {
  return {
    httpOnly,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    ...(cookieDomain ? { domain: cookieDomain } : {}),
  };
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  // Distinct cookie names so a concurrent Iconic (or other) NextAuth app on
  // localhost:3000 does not overwrite Survey's session (cookies ignore port).
  // In production the session cookie belongs to the single host (survey.excelcius.me); AUTH_COOKIE_DOMAIN is only for sharing it across subdomains.
  cookies: {
    sessionToken: { name: "questella.session-token", options: cookieOptions(true) },
    callbackUrl: { name: "questella.callback-url", options: cookieOptions(false) },
    csrfToken: { name: "questella.csrf-token", options: cookieOptions(true) },
  },
  providers: [
    // Google sign-in only exist when their credentials are configured (AUTH_GOOGLE_ID/SECRET).
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })]
      : []),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const email = credentials?.email;
        const password = credentials?.password;
        if (typeof email !== "string" || typeof password !== "string") {
          return null;
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    // Google sign-in: link to the account with the same (verified) email, or create one.
    async signIn({ account, profile }) {
      if (!account || account.provider === "credentials") return true;
      const email = typeof profile?.email === "string" ? profile.email.toLowerCase() : null;
      if (!email) return false;
      if (account.provider === "google" && profile?.email_verified !== true) return false;
      const existing = await prisma.user.findUnique({ where: { email } });
      if (!existing) {
        const name = typeof profile?.name === "string" ? profile.name : null;
        // Unusable password: this account signs in through the provider.
        const passwordHash = await bcrypt.hash(randomBytes(32).toString("hex"), 10);
        await prisma.user.create({ data: { email, name, passwordHash, hasPassword: false } });
      }
      return true;
    },
    async jwt({ token, user, account, profile }) {
      if (account && account.provider !== "credentials") {
        const email = typeof profile?.email === "string" ? profile.email.toLowerCase() : null;
        const dbUser = email
          ? await prisma.user.findUnique({ where: { email }, select: { id: true, passwordChangedAt: true } })
          : null;
        if (dbUser) {
          token.id = dbUser.id;
          token.pca = dbUser.passwordChangedAt?.getTime() ?? 0;
        }
      } else if (user) {
        token.id = user.id;
        const dbUser = await prisma.user.findUnique({ where: { id: user.id as string }, select: { passwordChangedAt: true } });
        token.pca = dbUser?.passwordChangedAt?.getTime() ?? 0;
      } else if (token.id) {
        // Sesión ya iniciada: si la contraseña se cambió después de emitirla (recuperación), deja de valer.
        const dbUser = await prisma.user.findUnique({ where: { id: token.id as string }, select: { passwordChangedAt: true } });
        if (!dbUser || (dbUser.passwordChangedAt?.getTime() ?? 0) !== ((token.pca as number | undefined) ?? 0)) return null;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) session.user.id = token.id as string;
      return session;
    },
  },
});

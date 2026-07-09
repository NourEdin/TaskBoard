import type { NextAuthConfig } from "next-auth";
import { allowGoogleSignIn } from "@/lib/auth-email";

/**
 * Edge-runtime-safe portion of the Auth.js config: no adapter, no Node-only
 * providers (bcrypt, Prisma). Consumed by `middleware.ts` so the middleware
 * bundle stays edge-compatible. The full config in `auth.ts` extends this with
 * the Prisma adapter, credentials/Google providers, and callbacks.
 */
export default {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "google") {
        return allowGoogleSignIn(
          profile as
            | { email?: string | null; email_verified?: boolean | null }
            | undefined,
        );
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        (token as { userId?: string }).userId = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      const userId = (token as { userId?: string }).userId;
      if (session.user && typeof userId === "string") {
        session.user.id = userId;
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      try {
        const parsed = new URL(url, baseUrl);
        if (parsed.origin === baseUrl) {
          return parsed.toString();
        }
      } catch {
        // fall through to baseUrl
      }
      return baseUrl;
    },
  },
} satisfies NextAuthConfig;

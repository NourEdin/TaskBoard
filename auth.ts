import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import type { Provider } from "next-auth/providers";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";
import { authorizeCredentials } from "@/lib/credentials-authorize";
import { normalizeEmail } from "@/lib/auth-linking";
import authConfig from "./auth.config";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

const providers: Provider[] = [
  Credentials({
    id: "credentials",
    name: "Email and password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      return authorizeCredentials(credentials);
    },
  }),
];

if (googleClientId && googleClientSecret) {
  providers.push(
    Google({
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      allowDangerousEmailAccountLinking: true,
    }),
  );
}

// Test-only credentials provider that lets Playwright simulate a Google sign-in
// without hitting real OAuth infrastructure. Never register in production even
// if AUTH_E2E_GOOGLE_MOCK is mis-set in a deployed environment.
if (
  process.env.NODE_ENV !== "production" &&
  process.env.AUTH_E2E_GOOGLE_MOCK === "1"
) {
  providers.push(
    Credentials({
      id: "test-google",
      name: "Test Google (E2E only)",
      credentials: {
        email: { label: "Email", type: "email" },
        name: { label: "Name", type: "text" },
        googleSub: { label: "Google Sub", type: "text" },
      },
      async authorize(credentials) {
        const email = normalizeEmail(
          typeof credentials?.email === "string" ? credentials.email : null,
        );
        const name =
          typeof credentials?.name === "string" ? credentials.name.trim() : "";
        const googleSub =
          typeof credentials?.googleSub === "string"
            ? credentials.googleSub.trim()
            : "";

        if (!email || !googleSub) return null;

        const existingAccount = await prisma.account.findUnique({
          where: {
            provider_providerAccountId: {
              provider: "google",
              providerAccountId: googleSub,
            },
          },
          select: { userId: true },
        });

        let userId: string | null = existingAccount?.userId ?? null;

        if (!userId) {
          const existingUser = await prisma.user.findUnique({
            where: { email },
            select: { id: true },
          });

          if (existingUser) {
            userId = existingUser.id;
          } else {
            const created = await prisma.user.create({
              data: {
                email,
                name: name || email.split("@")[0] || email,
                emailVerified: new Date(),
              },
              select: { id: true },
            });
            userId = created.id;
          }

          await prisma.account.create({
            data: {
              userId,
              type: "oauth",
              provider: "google",
              providerAccountId: googleSub,
            },
          });
        }

        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, email: true, name: true, image: true },
        });
        if (!user) return null;
        return user;
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  providers,
});

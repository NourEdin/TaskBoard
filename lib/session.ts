import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export interface SessionData {
  userId?: string;
  email?: string;
  displayName?: string;
}

function getSessionPassword(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set and at least 32 characters");
  }
  return secret;
}

export function getSessionOptions(): SessionOptions {
  return {
    password: getSessionPassword(),
    cookieName: "rtg_task_board_session",
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  };
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), getSessionOptions());
}

export async function setSessionUser(user: {
  id: string;
  email: string;
  displayName: string | null;
}) {
  const session = await getSession();
  session.userId = user.id;
  session.email = user.email;
  session.displayName = user.displayName ?? undefined;
  await session.save();
}

export async function destroySession() {
  const session = await getSession();
  session.destroy();
}

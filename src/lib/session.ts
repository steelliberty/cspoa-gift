import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { env } from "./env";
import { type Role, isAdminRole } from "./roles";

const COOKIE_NAME = "cspoa_session";
const CHALLENGE_COOKIE = "cspoa_2fa";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const CHALLENGE_SECONDS = 60 * 10;
const secret = new TextEncoder().encode(env.sessionSecret);

export type SessionPayload = {
  contributorId: string;
  email: string;
  isAdmin: boolean;
  role: Role;
  totpVerified: boolean;
};

export type SessionInput = {
  contributorId: string;
  email: string;
  role: Role;
  totpVerified?: boolean;
};

const cookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: "lax" as const,
  path: "/",
};

export async function createSession(input: SessionInput): Promise<void> {
  const role = input.role;
  const token = await new SignJWT({
    email: input.email,
    isAdmin: isAdminRole(role),
    role,
    totpVerified: input.totpVerified === true,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(input.contributorId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret);

  (await cookies()).set(COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub) return null;

    const role: Role =
      payload.role === "admin" || payload.role === "master"
        ? payload.role
        : payload.isAdmin === true
          ? "admin"
          : "contributor";

    return {
      contributorId: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      isAdmin: isAdminRole(role),
      role,
      totpVerified: payload.totpVerified === true,
    };
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
  store.delete(CHALLENGE_COOKIE);
}

/** Short-lived signed cookie between a successful magic link and TOTP entry. */
export async function createTwoFactorChallenge(
  contributorId: string,
): Promise<void> {
  const token = await new SignJWT({ scope: "2fa" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(contributorId)
    .setIssuedAt()
    .setExpirationTime(`${CHALLENGE_SECONDS}s`)
    .sign(secret);

  (await cookies()).set(CHALLENGE_COOKIE, token, {
    ...cookieOptions,
    maxAge: CHALLENGE_SECONDS,
  });
}

export async function getTwoFactorChallenge(): Promise<string | null> {
  const token = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    if (payload.scope !== "2fa" || !payload.sub) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export async function clearTwoFactorChallenge(): Promise<void> {
  (await cookies()).delete(CHALLENGE_COOKIE);
}

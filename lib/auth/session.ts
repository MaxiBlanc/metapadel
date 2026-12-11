/**
 * Sesión del administrador: un JWT firmado (HS256) guardado en una cookie HttpOnly.
 * Este archivo no usa la base de datos, así se puede importar también desde proxy.ts.
 */
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "metapadel_session";
const DURACION_SEGUNDOS = 60 * 60 * 24 * 7; // 7 días

export type SessionPayload = { adminId: number; nombre: string };

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET falta o es muy corto (mínimo 32 caracteres).");
  }
  return new TextEncoder().encode(secret);
}

export async function encryptSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SEGUNDOS}s`)
    .sign(getSecret());
}

/** Devuelve el contenido de la sesión, o null si el token falta, es inválido o venció. */
export async function decryptSession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify<SessionPayload>(token, getSecret(), {
      algorithms: ["HS256"],
    });
    return { adminId: payload.adminId, nombre: payload.nombre };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DURACION_SEGUNDOS,
};

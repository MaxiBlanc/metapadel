import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { decryptSession, SESSION_COOKIE } from "./session";

/**
 * Verifica la sesión desde el servidor (segunda capa además de proxy.ts).
 * Usar al principio de cada página / acción del panel de administración.
 */
export const requireAdmin = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await decryptSession(token);
  if (!session) redirect("/admin/login");
  return session;
});

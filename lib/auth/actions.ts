"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { admins } from "@/lib/db/schema";
import { encryptSession, SESSION_COOKIE, sessionCookieOptions } from "./session";

export type LoginState = { error?: string; email?: string } | undefined;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Completá el email y la contraseña.", email };
  }

  const [admin] = await db.select().from(admins).where(eq(admins.email, email));
  const passwordOk = admin ? await bcrypt.compare(password, admin.passwordHash) : false;

  // Mismo mensaje en ambos casos, para no revelar qué emails existen.
  if (!admin || !passwordOk) {
    return { error: "Email o contraseña incorrectos.", email };
  }

  const token = await encryptSession({ adminId: admin.id, nombre: admin.nombre });
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions);
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin/login");
}

import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Ingresar — Meta Padel" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-mist-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/logo.png" alt="Meta Padel" width={120} height={120} priority />
          <h1 className="mt-2 font-display text-xl font-bold text-navy-900">
            Panel de administración
          </h1>
          <p className="text-sm text-navy-700/70">Ingresá con tu cuenta de administrador</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}

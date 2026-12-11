import Image from "next/image";

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-white px-6 py-16 text-center">
      <Image
        src="/logo.png"
        alt="Meta Padel — Herrera, Entre Ríos"
        width={320}
        height={320}
        priority
      />
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-navy-900">MetaPadel</h1>
        <p className="text-royal-600">Página en construcción</p>
      </div>
      <span className="h-1 w-16 rounded-full bg-lime-500" aria-hidden />
    </main>
  );
}

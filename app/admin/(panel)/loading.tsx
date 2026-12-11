/** Se muestra al instante mientras una página del panel carga sus datos. */
export default function CargandoPanel() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-56 rounded-lg bg-mist-200" />
      <div className="h-4 w-80 max-w-full rounded bg-mist-200" />
      <div className="h-40 rounded-2xl bg-mist-100" />
      <span className="sr-only">Cargando…</span>
    </div>
  );
}

/** Sección del panel que aún no está construida. */
export function TarjetaPendiente({ titulo, descripcion }: { titulo: string; descripcion: string }) {
  return (
    <section className="rounded-2xl border border-celeste-2 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-extrabold">{titulo}</h2>
      <p className="mt-1 text-sm text-azul">{descripcion}</p>
      <p className="mt-3 inline-block rounded-full bg-celeste px-3 py-1 text-xs font-bold">Próximamente</p>
    </section>
  );
}

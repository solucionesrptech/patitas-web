import Link from "next/link";

/** Botón para volver a una pantalla anterior (enlace con aspecto de botón secundario). */
export function BotonVolver({ href, texto }: { href: string; texto: string }) {
  return (
    <Link
      href={href}
      className="mb-3 inline-flex min-h-11 items-center gap-1 rounded-lg border border-marino bg-white px-3 text-sm font-bold hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul"
    >
      <span aria-hidden>←</span> {texto}
    </Link>
  );
}

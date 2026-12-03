import Link from "next/link";

/** Sección del panel ya disponible: toda la tarjeta es un enlace. */
export function TarjetaEnlace({ href, titulo, descripcion }: { href: string; titulo: string; descripcion: string }) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-celeste-2 bg-white p-5 shadow-sm transition hover:border-turquesa hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
    >
      <h2 className="text-lg font-extrabold">{titulo}</h2>
      <p className="mt-1 text-sm text-azul">{descripcion}</p>
      <p className="mt-3 inline-block rounded-full bg-marino px-3 py-1 text-xs font-bold text-white group-hover:bg-azul">
        Administrar →
      </p>
    </Link>
  );
}

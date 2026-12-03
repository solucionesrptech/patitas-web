import Link from "next/link";
import { cerrarSesion } from "@/app/acciones-sesion";
import type { Usuario } from "@/lib/auth";
import { Huella } from "./huella";

const etiquetaRol = { SUPERUSUARIO: "Superusuario", ADMINISTRADORA: "Administradora" } as const;

export function EncabezadoPanel({ usuario }: { usuario: Usuario }) {
  const esSuper = usuario.rol === "SUPERUSUARIO";
  return (
    <header className="border-b border-celeste-2 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <Huella className="h-8 w-8 text-turquesa" />
          <span className="text-lg font-extrabold leading-tight">
            Patitas Callejeras
            <span className="block text-xs font-semibold text-azul">Reservas de castración</span>
          </span>
        </div>

        {esSuper && (
          <nav aria-label="Paneles" className="flex gap-1 text-sm font-bold">
            <Link href="/configuracion" className="inline-flex min-h-11 items-center rounded-lg px-3 hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul">
              Configuración
            </Link>
            <Link href="/reservas" className="inline-flex min-h-11 items-center rounded-lg px-3 hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul">
              Reservas
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-3 text-sm">
          <span>
            <span className="font-bold">{usuario.nombre}</span>
            {/* La etiqueta del rol solo aporta si el nombre no es el mismo rol (p. ej. "María" · Administradora). */}
            {usuario.nombre.trim().toLowerCase() !== etiquetaRol[usuario.rol].toLowerCase() && (
              <span className="ml-2 rounded-full bg-celeste-2 px-2 py-0.5 text-xs font-bold text-azul">
                {etiquetaRol[usuario.rol]}
              </span>
            )}
          </span>
          <form action={cerrarSesion}>
            <button
              type="submit"
              className="min-h-11 rounded-lg border border-marino px-3 font-bold hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul"
            >
              Cerrar sesión
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

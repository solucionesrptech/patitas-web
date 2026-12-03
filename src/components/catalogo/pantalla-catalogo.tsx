import Link from "next/link";
import type { Entidad } from "@/lib/catalogos";
import { FilaCatalogo } from "./fila-catalogo";
import { FormularioCatalogo } from "./formulario-catalogo";
import type { CampoCatalogo, RegistroCatalogo } from "./tipos";

interface Props {
  entidad: Entidad;
  titulo: string;
  descripcion: string;
  tituloNuevo: string;
  textoCrear: string;
  vacio: string;
  etiquetaInactivo: string;
  campos: CampoCatalogo[];
  registros: RegistroCatalogo[];
}

/** Pantalla de mantenedor de un catálogo: alta arriba, listado abajo. */
export function PantallaCatalogo(props: Props) {
  const { entidad, titulo, descripcion, tituloNuevo, textoCrear, vacio, etiquetaInactivo, campos, registros } = props;
  const activos = registros.filter((r) => r.activo).length;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 p-4">
      <nav aria-label="Ruta" className="mb-1 flex items-center text-sm font-semibold">
        <Link href="/configuracion" className="inline-flex min-h-11 items-center text-azul underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-azul">
          Configuración
        </Link>
        <span className="mx-1 text-azul" aria-hidden>
          /
        </span>
        <span>{titulo}</span>
      </nav>
      <h1 className="text-2xl font-extrabold">{titulo}</h1>
      <p className="mb-5 text-sm text-azul">{descripcion}</p>

      <section aria-labelledby="titulo-nuevo" className="mb-6 rounded-2xl border border-celeste-2 bg-white p-5 shadow-sm">
        <h2 id="titulo-nuevo" className="mb-3 text-lg font-extrabold">
          {tituloNuevo}
        </h2>
        <FormularioCatalogo entidad={entidad} campos={campos} textoBoton={textoCrear} />
      </section>

      <section aria-labelledby="titulo-lista">
        <h2 id="titulo-lista" className="mb-3 text-lg font-extrabold">
          {titulo} registrad{entidad === "sedes" ? "as" : "os"}{" "}
          <span className="text-sm font-bold text-azul">
            ({activos} activ{entidad === "sedes" ? "as" : "os"} de {registros.length})
          </span>
        </h2>
        {registros.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-celeste-2 bg-white p-5 text-sm text-azul">{vacio}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {registros.map((r) => (
              <FilaCatalogo key={r.id} entidad={entidad} campos={campos} registro={r} etiquetaInactivo={etiquetaInactivo} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

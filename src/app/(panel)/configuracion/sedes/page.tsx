import { Suspense } from "react";
import { PantallaCatalogo } from "@/components/catalogo/pantalla-catalogo";
import { Cargando } from "@/components/cargando";
import { EncabezadoPanel } from "@/components/encabezado-panel";
import { exigirUsuario } from "@/lib/auth";
import { listarCatalogo, type Sede } from "@/lib/catalogos";

const campos = [
  { nombre: "nombre", etiqueta: "Nombre", max: 80, ejemplo: "Ej.: Viña del Mar" },
  { nombre: "direccion", etiqueta: "Dirección", max: 200, ejemplo: "Ej.: Av. Libertad 123" },
];

/** Mantenedor de sedes: solo superusuario. */
export default function PaginaSedes() {
  return (
    <Suspense fallback={<Cargando />}>
      <Sedes />
    </Suspense>
  );
}

async function Sedes() {
  const usuario = await exigirUsuario(["SUPERUSUARIO"]);
  const sedes = await listarCatalogo<Sede>("sedes");
  return (
    <>
      <EncabezadoPanel usuario={usuario} />
      <PantallaCatalogo
        entidad="sedes"
        titulo="Sedes"
        descripcion="Lugares donde se realizan las jornadas. Una sede desactivada no se puede elegir en jornadas nuevas."
        tituloNuevo="Nueva sede"
        textoCrear="Agregar sede"
        vacio="Todavía no hay sedes. Agrega la primera con el formulario de arriba."
        etiquetaInactivo="Inactiva"
        campos={campos}
        registros={sedes.map((s) => ({
          id: s.id,
          nombre: s.nombre,
          activo: s.activa,
          detalle: s.direccion,
          valores: { nombre: s.nombre, direccion: s.direccion },
        }))}
      />
    </>
  );
}

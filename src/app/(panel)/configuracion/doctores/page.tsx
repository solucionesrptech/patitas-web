import { Suspense } from "react";
import { PantallaCatalogo } from "@/components/catalogo/pantalla-catalogo";
import { Cargando } from "@/components/cargando";
import { EncabezadoPanel } from "@/components/encabezado-panel";
import { exigirUsuario } from "@/lib/auth";
import { listarCatalogo, type Doctor } from "@/lib/catalogos";

const campos = [{ nombre: "nombre", etiqueta: "Nombre", max: 100, ejemplo: "Ej.: Dra. Camila Rojas" }];

/** Mantenedor de doctores: solo superusuario. */
export default function PaginaDoctores() {
  return (
    <Suspense fallback={<Cargando />}>
      <Doctores />
    </Suspense>
  );
}

async function Doctores() {
  const usuario = await exigirUsuario(["SUPERUSUARIO"]);
  const doctores = await listarCatalogo<Doctor>("doctores");
  return (
    <>
      <EncabezadoPanel usuario={usuario} />
      <PantallaCatalogo
        entidad="doctores"
        titulo="Doctores"
        descripcion="Doctores que se pueden asignar a cada reserva. Un doctor desactivado no aparece en reservas nuevas."
        tituloNuevo="Nuevo doctor"
        textoCrear="Agregar doctor"
        vacio="Todavía no hay doctores. Agrega el primero con el formulario de arriba."
        etiquetaInactivo="Inactivo"
        campos={campos}
        registros={doctores.map((d) => ({
          id: d.id,
          nombre: d.nombre,
          activo: d.activo,
          valores: { nombre: d.nombre },
        }))}
      />
    </>
  );
}

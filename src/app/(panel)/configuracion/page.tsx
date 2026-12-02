import { Suspense } from "react";
import { Cargando } from "@/components/cargando";
import { EncabezadoPanel } from "@/components/encabezado-panel";
import { TarjetaPendiente } from "@/components/tarjeta-pendiente";
import { exigirUsuario } from "@/lib/auth";

/** Panel de configuración: solo superusuario. */
export default function PaginaConfiguracion() {
  return (
    <Suspense fallback={<Cargando />}>
      <PanelConfiguracion />
    </Suspense>
  );
}

async function PanelConfiguracion() {
  const usuario = await exigirUsuario(["SUPERUSUARIO"]);
  return (
    <>
      <EncabezadoPanel usuario={usuario} />
      <main className="mx-auto w-full max-w-5xl flex-1 p-4">
        <h1 className="text-2xl font-extrabold">Configuración</h1>
        <p className="mb-5 text-sm text-azul">Catálogos y accesos del sistema.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TarjetaPendiente titulo="Sedes" descripcion="Lugares donde se realizan las jornadas: nombre y dirección." />
          <TarjetaPendiente titulo="Doctores" descripcion="Doctores que pueden asignarse a cada reserva." />
          <TarjetaPendiente titulo="Usuarios" descripcion="Cuentas de acceso y su rol." />
        </div>
      </main>
    </>
  );
}

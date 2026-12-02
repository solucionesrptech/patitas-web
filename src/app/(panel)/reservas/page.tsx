import { Suspense } from "react";
import { Cargando } from "@/components/cargando";
import { EncabezadoPanel } from "@/components/encabezado-panel";
import { TarjetaPendiente } from "@/components/tarjeta-pendiente";
import { exigirUsuario } from "@/lib/auth";

/** Panel de reservas: administradora (y superusuario). */
export default function PaginaReservas() {
  return (
    <Suspense fallback={<Cargando />}>
      <PanelReservas />
    </Suspense>
  );
}

async function PanelReservas() {
  const usuario = await exigirUsuario(["ADMINISTRADORA", "SUPERUSUARIO"]);
  return (
    <>
      <EncabezadoPanel usuario={usuario} />
      <main className="mx-auto w-full max-w-5xl flex-1 p-4">
        <h1 className="text-2xl font-extrabold">Reservas</h1>
        <p className="mb-5 text-sm text-azul">Jornadas de operación y reservas por hora (10:00 a 21:00, 4 cupos por hora).</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TarjetaPendiente titulo="Jornadas" descripcion="Elegir fecha y sede para preparar un día de operación." />
          <TarjetaPendiente titulo="Reservas del día" descripcion="Paciente, doctor, hora y abono de cada operación." />
        </div>
      </main>
    </>
  );
}

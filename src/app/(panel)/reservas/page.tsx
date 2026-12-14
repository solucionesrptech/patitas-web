import { Suspense } from "react";
import { connection } from "next/server";
import { Cargando } from "@/components/cargando";
import { EncabezadoPanel } from "@/components/encabezado-panel";
import { NavegacionPeriodo, periodo } from "@/components/jornadas/navegacion-periodo";
import { CalendarioReservas } from "@/components/reservas/calendario-reservas";
import { exigirUsuario } from "@/lib/auth";
import { esMes, finDeMes, hoySantiago } from "@/lib/fechas";
import { listarJornadas } from "@/lib/jornadas";

/** Calendario de reservas (administradora y superusuario). 12 horas × 4 cupos por hora, con tope de 30 reservas por día. */
export default function PaginaReservas({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  return (
    <Suspense fallback={<Cargando />}>
      <PanelReservas searchParams={searchParams} />
    </Suspense>
  );
}

async function PanelReservas({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const usuario = await exigirUsuario(["ADMINISTRADORA", "SUPERUSUARIO"]);
  await connection(); // "hoy" se calcula en cada solicitud
  const hoy = hoySantiago();
  const mesActual = hoy.slice(0, 7);
  const { desde: pedido } = await searchParams;
  const { desde, meses, hasta } = periodo(pedido, mesActual, esMes);
  const jornadas = await listarJornadas(`${desde}-01`, finDeMes(hasta));

  return (
    <>
      <EncabezadoPanel usuario={usuario} />
      <main className="mx-auto w-full max-w-6xl flex-1 p-4">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">Reservas</h1>
            <p className="text-sm text-azul">
              Elige un día con jornada para ver sus horas (10:00 a 21:00, 4 cupos por hora y 30 por día) y reservar.
            </p>
          </div>
          <NavegacionPeriodo base="/reservas" desde={desde} mesActual={mesActual} />
        </div>
        <CalendarioReservas meses={meses} hoy={hoy} jornadas={jornadas} cuposPorDia={30} />
      </main>
    </>
  );
}

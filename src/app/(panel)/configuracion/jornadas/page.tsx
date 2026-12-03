import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Cargando } from "@/components/cargando";
import { EncabezadoPanel } from "@/components/encabezado-panel";
import { CalendarioJornadas } from "@/components/jornadas/calendario-jornadas";
import { exigirUsuario } from "@/lib/auth";
import { listarCatalogo, type Doctor, type Sede } from "@/lib/catalogos";
import { esMes, finDeMes, hoySantiago, nombreMes, sumarMeses } from "@/lib/fechas";
import { listarJornadas } from "@/lib/jornadas";

const MESES = 12;

/** Calendario de jornadas (fecha + sede + doctores): solo superusuario. */
export default function PaginaJornadas({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  return (
    <Suspense fallback={<Cargando />}>
      <Jornadas searchParams={searchParams} />
    </Suspense>
  );
}

async function Jornadas({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const usuario = await exigirUsuario(["SUPERUSUARIO"]);
  await connection(); // "hoy" se calcula en cada solicitud, nunca en el prerender
  const hoy = hoySantiago();
  const mesActual = hoy.slice(0, 7);
  const { desde: pedido } = await searchParams;
  // Nunca antes del mes actual: los días pasados no se pueden modificar.
  const desde = esMes(pedido) && pedido > mesActual ? pedido : mesActual;
  const meses = Array.from({ length: MESES }, (_, i) => sumarMeses(desde, i));
  const hasta = meses[MESES - 1];

  const [jornadas, sedes, doctores] = await Promise.all([
    listarJornadas(`${desde}-01`, finDeMes(hasta)),
    listarCatalogo<Sede>("sedes"),
    listarCatalogo<Doctor>("doctores"),
  ]);

  const anterior = sumarMeses(desde, -MESES) < mesActual ? mesActual : sumarMeses(desde, -MESES);
  const enlace =
    "inline-flex min-h-11 items-center rounded-lg border border-marino px-3 text-sm font-bold hover:bg-white focus-visible:outline-2 focus-visible:outline-azul";

  return (
    <>
      <EncabezadoPanel usuario={usuario} />
      <main className="mx-auto w-full max-w-6xl flex-1 p-4">
        <nav aria-label="Ruta" className="mb-1 flex items-center text-sm font-semibold">
          <Link
            href="/configuracion"
            className="inline-flex min-h-11 items-center text-azul underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-azul"
          >
            Configuración
          </Link>
          <span className="mx-1 text-azul" aria-hidden>
            /
          </span>
          <span>Jornadas</span>
        </nav>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">Jornadas</h1>
            <p className="text-sm text-azul">
              Elige un día para asignar la sede y los doctores. Solo se pueden modificar hoy y los días futuros.
            </p>
          </div>
          <nav aria-label="Período" className="flex items-center gap-2">
            {desde > mesActual && (
              <Link href={anterior === mesActual ? "/configuracion/jornadas" : `/configuracion/jornadas?desde=${anterior}`} className={enlace}>
                ← 12 meses anteriores
              </Link>
            )}
            <span className="inline-block text-sm font-bold first-letter:uppercase">
              {nombreMes(desde)} – {nombreMes(hasta)}
            </span>
            <Link href={`/configuracion/jornadas?desde=${sumarMeses(desde, MESES)}`} className={enlace}>
              12 meses siguientes →
            </Link>
          </nav>
        </div>

        <CalendarioJornadas
          meses={meses}
          hoy={hoy}
          jornadas={jornadas}
          sedes={sedes.filter((s) => s.activa).map(({ id, nombre, direccion }) => ({ id, nombre, direccion }))}
          doctores={doctores.filter((d) => d.activo).map(({ id, nombre }) => ({ id, nombre }))}
        />
      </main>
    </>
  );
}

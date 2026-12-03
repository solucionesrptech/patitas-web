import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Cargando } from "@/components/cargando";
import { EncabezadoPanel } from "@/components/encabezado-panel";
import { AgendaDia } from "@/components/reservas/agenda-dia";
import { exigirUsuario } from "@/lib/auth";
import { fechaLarga, hoySantiago } from "@/lib/fechas";
import { obtenerAgenda } from "@/lib/reservas";

/** 'YYYY-MM-DD' de un día que existe (2031-02-30 no: Date lo convertiría en 2 de marzo). */
function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const d = new Date(`${fecha}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === fecha;
}

/** Agenda de un día: 12 horas con su ocupación y reservas. */
export default function PaginaDia({ params }: { params: Promise<{ fecha: string }> }) {
  return (
    <Suspense fallback={<Cargando />}>
      <Dia params={params} />
    </Suspense>
  );
}

async function Dia({ params }: { params: Promise<{ fecha: string }> }) {
  const usuario = await exigirUsuario(["ADMINISTRADORA", "SUPERUSUARIO"]);
  await connection();
  const { fecha } = await params;
  if (!esFechaValida(fecha)) notFound();
  const agenda = await obtenerAgenda(fecha);
  const pasado = fecha < hoySantiago();
  const volver = `/reservas${fecha.slice(0, 7) > hoySantiago().slice(0, 7) ? `?desde=${fecha.slice(0, 7)}` : ""}`;

  return (
    <>
      <EncabezadoPanel usuario={usuario} />
      <main className="mx-auto w-full max-w-6xl flex-1 p-4">
        <Link
          href={volver}
          className="mb-1 inline-flex min-h-11 items-center text-sm font-semibold text-azul underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-azul"
        >
          ← Volver al calendario
        </Link>

        {!agenda ? (
          <section className="rounded-2xl border border-celeste-2 bg-white p-5">
            <h1 className="text-2xl font-extrabold first-letter:uppercase">{fechaLarga(fecha)}</h1>
            <p className="mt-2 text-azul">Este día no tiene jornada, así que no se puede reservar.</p>
          </section>
        ) : (
          <>
            <header className="sticky top-0 z-10 -mx-4 mb-4 border-b border-celeste-2 bg-celeste/95 px-4 py-3 backdrop-blur">
              <h1 className="text-2xl font-extrabold first-letter:uppercase">{fechaLarga(agenda.fecha)}</h1>
              <p className="font-bold">
                {agenda.sede.nombre} <span className="font-semibold text-azul">· {agenda.sede.direccion}</span>
              </p>
              <p className="text-sm text-azul">
                Doctores del día: {agenda.doctores.map((d) => d.nombre).join(", ")}
                {pasado && " · Este día ya pasó: solo lectura."}
              </p>
            </header>
            <AgendaDia agenda={agenda} />
          </>
        )}
      </main>
    </>
  );
}

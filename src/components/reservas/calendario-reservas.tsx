"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { coloresSede } from "@/components/jornadas/colores-sede";
import { LeyendaSedes } from "@/components/jornadas/leyenda-sedes";
import { MesCalendario, type DetalleJornada } from "@/components/jornadas/mes-calendario";
import type { JornadaDia } from "@/components/jornadas/tipos";

interface Props {
  meses: string[];
  hoy: string;
  jornadas: JornadaDia[];
  cuposPorDia: number;
}

/** Calendario de reservas: solo se eligen días con jornada (hoy o futuros); abre la agenda del día. */
export function CalendarioReservas({ meses, hoy, jornadas, cuposPorDia }: Props) {
  const router = useRouter();
  const porFecha = useMemo(() => new Map(jornadas.map((j) => [j.fecha, j])), [jornadas]);
  const { estiloDe, leyenda } = useMemo(() => coloresSede([], jornadas), [jornadas]);

  const detalle: DetalleJornada = (j) => {
    const n = j.reservasActivas ?? 0;
    return { corto: String(n), largo: `con ${n} ${n === 1 ? "reserva" : "reservas"} de ${cuposPorDia} cupos` };
  };

  return (
    <>
      <LeyendaSedes leyenda={leyenda} estiloDe={estiloDe} nota="“·5” = reservas del día" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {meses.map((mes) => (
          <MesCalendario
            key={mes}
            mes={mes}
            hoy={hoy}
            jornadas={porFecha}
            estiloDe={estiloDe}
            habilitado={(fecha, jornada) => !!jornada && fecha >= hoy}
            detalle={detalle}
            sinJornada="sin jornada, no se puede reservar"
            alElegir={(fecha) => router.push(`/reservas/${fecha}`)}
          />
        ))}
      </div>
    </>
  );
}

"use client";

import { useMemo, useState } from "react";
import { coloresSede } from "./colores-sede";
import { LeyendaSedes } from "./leyenda-sedes";
import { MesCalendario } from "./mes-calendario";
import { ModalJornada } from "./modal-jornada";
import type { DoctorOpcion, JornadaDia, SedeOpcion } from "./tipos";

interface Props {
  meses: string[];
  hoy: string;
  jornadas: JornadaDia[];
  sedes: SedeOpcion[];
  doctores: DoctorOpcion[];
}

/** Calendario de 12 meses: cada día (hoy o futuro) abre el modal de su jornada. */
export function CalendarioJornadas({ meses, hoy, jornadas, sedes, doctores }: Props) {
  const [fechaAbierta, setFechaAbierta] = useState<string>();
  const [aviso, setAviso] = useState<string>();

  const porFecha = useMemo(() => new Map(jornadas.map((j) => [j.fecha, j])), [jornadas]);

  const { estiloDe, leyenda } = useMemo(() => coloresSede(sedes, jornadas), [sedes, jornadas]);

  return (
    <>
      <div aria-live="polite" className="min-h-0">
        {aviso && (
          <p role="status" className="mb-4 rounded-lg bg-exito-fondo px-3 py-2 text-sm font-semibold text-exito first-letter:uppercase">
            {aviso}
          </p>
        )}
      </div>

      <LeyendaSedes leyenda={leyenda} estiloDe={estiloDe} nota="“·2” = cantidad de doctores" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {meses.map((mes) => (
          <MesCalendario
            key={mes}
            mes={mes}
            hoy={hoy}
            jornadas={porFecha}
            estiloDe={estiloDe}
            alElegir={(f) => {
              setAviso(undefined);
              setFechaAbierta(f);
            }}
          />
        ))}
      </div>

      {fechaAbierta && (
        <ModalJornada
          key={fechaAbierta}
          fecha={fechaAbierta}
          jornada={porFecha.get(fechaAbierta)}
          sedes={sedes}
          doctores={doctores}
          alCerrar={(mensaje) => {
            setFechaAbierta(undefined);
            if (mensaje) setAviso(mensaje);
          }}
        />
      )}
    </>
  );
}

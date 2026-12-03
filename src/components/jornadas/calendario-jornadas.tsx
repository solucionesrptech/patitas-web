"use client";

import { useMemo, useState } from "react";
import { MesCalendario } from "./mes-calendario";
import { ModalJornada } from "./modal-jornada";
import { estiloSede, siglaSede, type DoctorOpcion, type JornadaDia, type SedeOpcion } from "./tipos";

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

  // Color estable por sede: primero las activas (orden del catálogo), luego las que solo aparecen en jornadas.
  const { estiloDe, leyenda } = useMemo(() => {
    const orden = new Map<string, { nombre: string; direccion: string }>();
    for (const s of sedes) orden.set(s.id, s);
    for (const j of jornadas) if (!orden.has(j.sede.id)) orden.set(j.sede.id, j.sede);
    const indices = new Map([...orden.keys()].map((id, i) => [id, i]));
    const usadas = new Set(jornadas.map((j) => j.sede.id));
    return {
      estiloDe: (id: string) => estiloSede(indices.get(id) ?? 0),
      leyenda: [...orden.entries()].filter(([id]) => usadas.has(id)).map(([id, s]) => ({ id, ...s })),
    };
  }, [sedes, jornadas]);

  return (
    <>
      <div aria-live="polite" className="min-h-0">
        {aviso && (
          <p role="status" className="mb-4 rounded-lg bg-exito-fondo px-3 py-2 text-sm font-semibold text-exito first-letter:uppercase">
            {aviso}
          </p>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="font-bold">Sedes en este período:</span>
        {leyenda.length === 0 && <span className="text-azul">todavía no hay jornadas.</span>}
        {leyenda.map((s) => (
          <span key={s.id} className="flex items-center gap-1.5">
            <span className={`rounded px-1.5 py-0.5 text-xs font-extrabold ${estiloDe(s.id)}`}>{siglaSede(s.nombre)}</span>
            {s.nombre}
          </span>
        ))}
        <span className="flex items-center gap-1.5 text-azul">
          <span className="inline-block h-4 w-4 rounded ring-2 ring-marino" aria-hidden /> Hoy
        </span>
        <span className="text-azul">“·2” = cantidad de doctores</span>
      </div>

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

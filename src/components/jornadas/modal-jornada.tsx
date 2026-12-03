"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { guardarJornada, quitarJornada } from "@/app/(panel)/configuracion/jornadas/acciones-jornadas";
import { fechaLarga } from "@/lib/fechas";
import type { DoctorOpcion, JornadaDia, SedeOpcion } from "./tipos";

interface Props {
  fecha: string;
  jornada?: JornadaDia;
  sedes: SedeOpcion[];
  doctores: DoctorOpcion[];
  alCerrar: (mensaje?: string) => void;
}

/** Modal para crear, editar o quitar la jornada de un día. */
export function ModalJornada({ fecha, jornada, sedes, doctores, alCerrar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [sedeId, setSedeId] = useState(jornada?.sede.activa ? jornada.sede.id : "");
  const [elegidos, setElegidos] = useState<Set<string>>(
    () => new Set(jornada?.doctores.filter((d) => d.activo).map((d) => d.id) ?? []),
  );
  const [error, setError] = useState<string>();
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const [pendiente, iniciar] = useTransition();

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  const inactivos = [
    ...(jornada && !jornada.sede.activa ? [`la sede ${jornada.sede.nombre}`] : []),
    ...(jornada?.doctores.filter((d) => !d.activo).map((d) => d.nombre) ?? []),
  ];

  function alternar(doctorId: string) {
    setElegidos((prev) => {
      const s = new Set(prev);
      if (s.has(doctorId)) s.delete(doctorId);
      else s.add(doctorId);
      return s;
    });
  }

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!sedeId) return setError("Elige una sede.");
    if (elegidos.size === 0) return setError("Elige al menos un doctor.");
    iniciar(async () => {
      const r = await guardarJornada(fecha, sedeId, [...elegidos]);
      if (r.error) setError(r.error);
      else alCerrar(`Jornada del ${fechaLarga(fecha)} guardada.`);
    });
  }

  function quitar() {
    setError(undefined);
    iniciar(async () => {
      const r = await quitarJornada(fecha);
      if (r.error) {
        setError(r.error);
        setConfirmarQuitar(false);
      } else alCerrar(`Jornada del ${fechaLarga(fecha)} quitada.`);
    });
  }

  return (
    <dialog
      ref={dialogo}
      onClose={() => alCerrar()}
      aria-labelledby={`${id}-titulo`}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl bg-white p-0 text-marino shadow-xl backdrop:bg-marino/50"
    >
      <form onSubmit={guardar} className="flex flex-col gap-4 p-5" noValidate>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-azul">{jornada ? "Editar jornada" : "Nueva jornada"}</p>
          <h2 id={`${id}-titulo`} className="text-xl font-extrabold first-letter:uppercase">
            {fechaLarga(fecha)}
          </h2>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-sede`} className="text-sm font-bold">
            Sede
          </label>
          <select
            id={`${id}-sede`}
            value={sedeId}
            onChange={(e) => setSedeId(e.target.value)}
            required
            className="min-h-11 rounded-lg border border-celeste-2 bg-white px-3 focus-visible:outline-2 focus-visible:outline-azul"
          >
            <option value="">Elige una sede…</option>
            {sedes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre} — {s.direccion}
              </option>
            ))}
          </select>
          {sedes.length === 0 && <p className="text-sm text-error">No hay sedes activas. Agrégalas en Configuración → Sedes.</p>}
        </div>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-bold">
            Doctores del día <span className="font-semibold text-azul">({elegidos.size} elegidos)</span>
          </legend>
          {doctores.length === 0 ? (
            <p className="text-sm text-error">No hay doctores activos. Agrégalos en Configuración → Doctores.</p>
          ) : (
            <div className="grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
              {doctores.map((d) => (
                <label
                  key={d.id}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-celeste-2 px-3 has-[:checked]:border-turquesa has-[:checked]:bg-celeste"
                >
                  <input type="checkbox" checked={elegidos.has(d.id)} onChange={() => alternar(d.id)} className="h-5 w-5 accent-marino" />
                  <span className="text-sm font-semibold">{d.nombre}</span>
                </label>
              ))}
            </div>
          )}
        </fieldset>

        {inactivos.length > 0 && (
          <p className="rounded-lg bg-celeste px-3 py-2 text-sm">
            Esta jornada tenía {inactivos.join(", ")}, que ya no están activos. Elige reemplazos para guardar.
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-error-fondo px-3 py-2 text-sm font-semibold text-error">
            {error}
          </p>
        )}

        {confirmarQuitar ? (
          <div className="flex flex-col gap-2 rounded-lg border border-error bg-error-fondo p-3" role="alertdialog" aria-label="Confirmar">
            <p className="text-sm font-bold text-error">¿Quitar la jornada de este día? Se borra la sede y los doctores asignados.</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={quitar}
                disabled={pendiente}
                className="min-h-11 rounded-lg bg-error px-4 font-bold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error disabled:opacity-60"
              >
                {pendiente ? "Quitando…" : "Sí, quitar jornada"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmarQuitar(false)}
                className="min-h-11 rounded-lg border border-marino px-4 font-bold hover:bg-white focus-visible:outline-2 focus-visible:outline-azul"
              >
                No, volver
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={pendiente}
              className="min-h-11 rounded-lg bg-marino px-4 font-bold text-white hover:bg-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:opacity-60"
            >
              {pendiente ? "Guardando…" : "Guardar jornada"}
            </button>
            <button
              type="button"
              onClick={() => dialogo.current?.close()}
              className="min-h-11 rounded-lg border border-marino px-4 font-bold hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul"
            >
              Cancelar
            </button>
            {jornada && (
              <button
                type="button"
                onClick={() => setConfirmarQuitar(true)}
                className="ml-auto min-h-11 rounded-lg px-3 font-bold text-error underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-error"
              >
                Quitar jornada
              </button>
            )}
          </div>
        )}
      </form>
    </dialog>
  );
}

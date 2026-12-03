"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { crearReserva } from "@/app/(panel)/reservas/acciones-reservas";
import { fechaLarga } from "@/lib/fechas";
import { etiquetaHora, montoCLP } from "./formato";

interface Props {
  fecha: string;
  hora: number;
  sede: string;
  doctores: { id: string; nombre: string }[];
  alCerrar: (mensaje?: string) => void;
}

const campo =
  "min-h-11 w-full rounded-lg border border-celeste-2 bg-white px-3 focus-visible:outline-2 focus-visible:outline-azul";

/** Modal para reservar una hora: doctor del día, dueño, mascota, especie, sexo, edad y abono. */
export function ModalReserva({ fecha, hora, sede, doctores, alCerrar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [error, setError] = useState<string>();
  const [abono, setAbono] = useState("");
  const [pendiente, iniciar] = useTransition();

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  const abonoNumero = abono === "" ? 0 : Number(abono);

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    const f = new FormData(e.currentTarget);
    const texto = (k: string) => String(f.get(k) ?? "").trim();
    const entero = (k: string) => (texto(k) === "" ? NaN : Number(texto(k)));

    const datos = {
      fecha,
      hora,
      doctorId: texto("doctorId"),
      nombreDueno: texto("nombreDueno"),
      nombreMascota: texto("nombreMascota"),
      especie: texto("especie") as "PERRO" | "GATO",
      sexo: texto("sexo") as "MACHO" | "HEMBRA",
      edadAnios: entero("edadAnios"),
      edadMeses: entero("edadMeses"),
      abono: abonoNumero,
    };

    // Validación rápida para orientar; la regla real la aplica la API.
    if (!datos.doctorId) return setError("Elige un doctor.");
    if (!datos.nombreDueno) return setError("Escribe el nombre del dueño.");
    if (!datos.nombreMascota) return setError("Escribe el nombre de la mascota.");
    if (!datos.especie) return setError("Elige si es perro o gato.");
    if (!datos.sexo) return setError("Elige si es macho o hembra.");
    if (!Number.isInteger(datos.edadAnios) || datos.edadAnios < 0 || datos.edadAnios > 30)
      return setError("Los años de edad deben estar entre 0 y 30.");
    if (!Number.isInteger(datos.edadMeses) || datos.edadMeses < 0 || datos.edadMeses > 11)
      return setError("Los meses de edad deben estar entre 0 y 11.");

    iniciar(async () => {
      const r = await crearReserva(datos);
      if (r.error) setError(r.error);
      else alCerrar(`Reserva de ${datos.nombreMascota} guardada a las ${etiquetaHora(hora)}.`);
    });
  }

  return (
    <dialog
      ref={dialogo}
      onClose={() => alCerrar()}
      aria-labelledby={`${id}-titulo`}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100%-2rem))] rounded-2xl bg-white p-0 text-marino shadow-xl backdrop:bg-marino/50"
    >
      <form onSubmit={enviar} className="flex flex-col gap-4 p-5" noValidate>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-azul">Nueva reserva · {sede}</p>
          <h2 id={`${id}-titulo`} className="text-xl font-extrabold first-letter:uppercase">
            {fechaLarga(fecha)}, {etiquetaHora(hora)}
          </h2>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-doctor`} className="text-sm font-bold">
            Doctor
          </label>
          <select id={`${id}-doctor`} name="doctorId" required defaultValue={doctores.length === 1 ? doctores[0].id : ""} className={campo}>
            <option value="">Elige un doctor…</option>
            {doctores.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-dueno`} className="text-sm font-bold">
              Nombre del dueño
            </label>
            <input id={`${id}-dueno`} name="nombreDueno" required maxLength={100} autoComplete="off" className={campo} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-mascota`} className="text-sm font-bold">
              Nombre de la mascota
            </label>
            <input id={`${id}-mascota`} name="nombreMascota" required maxLength={60} autoComplete="off" className={campo} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Opciones nombre="especie" titulo="Especie" opciones={[["PERRO", "Perro"], ["GATO", "Gato"]]} />
          <Opciones nombre="sexo" titulo="Sexo" opciones={[["MACHO", "Macho"], ["HEMBRA", "Hembra"]]} />
        </div>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-bold">Edad</legend>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-anios`} className="text-xs font-bold text-azul">
                Años
              </label>
              <input id={`${id}-anios`} name="edadAnios" type="number" inputMode="numeric" min={0} max={30} step={1} defaultValue={0} required className={campo} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-meses`} className="text-xs font-bold text-azul">
                Meses
              </label>
              <input id={`${id}-meses`} name="edadMeses" type="number" inputMode="numeric" min={0} max={11} step={1} defaultValue={0} required className={campo} />
            </div>
          </div>
        </fieldset>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-abono`} className="text-sm font-bold">
            Abono (pesos)
          </label>
          <div className="flex items-center gap-2">
            <span className="font-bold" aria-hidden>
              $
            </span>
            <input
              id={`${id}-abono`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={abono === "" ? "" : Number(abono).toLocaleString("es-CL")}
              onChange={(e) => setAbono(e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 8))}
              aria-describedby={`${id}-abono-ayuda`}
              className={campo}
            />
          </div>
          <p id={`${id}-abono-ayuda`} className="text-sm text-azul">
            {abonoNumero > 0 ? `Se registrará un abono de ${montoCLP(abonoNumero)}.` : "Vacío o 0 = sin abono."}
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-error-fondo px-3 py-2 text-sm font-semibold text-error">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={pendiente}
            className="min-h-11 rounded-lg bg-marino px-4 font-bold text-white hover:bg-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:opacity-60"
          >
            {pendiente ? "Guardando…" : "Guardar reserva"}
          </button>
          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            className="min-h-11 rounded-lg border border-marino px-4 font-bold hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul"
          >
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  );
}

function Opciones({ nombre, titulo, opciones }: { nombre: string; titulo: string; opciones: [string, string][] }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-bold">{titulo}</legend>
      <div className="grid grid-cols-2 gap-2">
        {opciones.map(([valor, texto]) => (
          <label
            key={valor}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-celeste-2 px-3 font-semibold has-[:checked]:border-turquesa has-[:checked]:bg-celeste has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-azul"
          >
            <input type="radio" name={nombre} value={valor} required className="h-5 w-5 accent-marino" />
            {texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

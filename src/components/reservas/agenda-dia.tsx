"use client";

import { useState } from "react";
import type { Agenda } from "@/lib/reservas";
import { etiquetaHora, montoCLP, textoAbono, textoEdad, textoEspecie, textoSexo } from "./formato";
import { ModalReserva } from "./modal-reserva";
import { resumenWhatsApp } from "./resumen-whatsapp";

/** Las 12 horas del día con ocupación n/4, sus reservas y el botón para reservar. */
export function AgendaDia({ agenda }: { agenda: Agenda }) {
  const [horaAbierta, setHoraAbierta] = useState<number>();
  const [aviso, setAviso] = useState<string>();
  const doctores = agenda.doctores.filter((d) => d.activo);
  const cupo = agenda.cupoPorHora;
  const hayReservas = agenda.horas.some((h) => h.reservas.length > 0);

  async function copiarResumen() {
    try {
      // Solo se copia al portapapeles del equipo: la app no envía nada a WhatsApp.
      await navigator.clipboard.writeText(resumenWhatsApp(agenda));
      setAviso("Resumen copiado. Pégalo en WhatsApp.");
    } catch {
      setAviso("No se pudo copiar el resumen. Inténtalo de nuevo.");
    }
  }

  const libresDia = Math.max(agenda.cupoPorDia - agenda.ocupadasDia, 0);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <section
            aria-label="Cupos del día"
            className={`flex min-w-56 flex-col gap-1.5 rounded-2xl border px-4 py-3 ${
              agenda.diaCompleto ? "border-azul bg-celeste-2" : "border-celeste-2 bg-white shadow-sm"
            }`}
          >
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-bold">Cupos del día</span>
              <span className="text-lg font-extrabold">
                {agenda.ocupadasDia}/{agenda.cupoPorDia}
              </span>
            </p>
            <span className="h-2 overflow-hidden rounded-full bg-celeste-2" aria-hidden>
              <span
                className="block h-full rounded-full bg-marino"
                style={{
                  width: `${Math.min((agenda.ocupadasDia / agenda.cupoPorDia) * 100, 100)}%`,
                }}
              />
            </span>
            <p className={`text-xs font-bold ${agenda.diaCompleto ? "text-marino" : "text-azul"}`}>
              {agenda.diaCompleto
                ? "Día completo: no se aceptan más reservas"
                : `${libresDia} ${libresDia === 1 ? "cupo libre" : "cupos libres"} de ${agenda.cupoPorDia}`}
            </p>
          </section>
          <section aria-label="Abonos del día" className="flex min-w-48 flex-col gap-1.5 rounded-2xl border border-celeste-2 bg-white px-4 py-3 shadow-sm">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-bold">Abonos del día</span>
              <span className="text-lg font-extrabold">{montoCLP(agenda.totalAbonos)}</span>
            </p>
            <p className="text-xs font-bold text-azul">
              {agenda.ocupadasDia === 0 ? "Todavía no hay reservas" : `Suma de ${agenda.ocupadasDia} ${agenda.ocupadasDia === 1 ? "reserva" : "reservas"}`}
            </p>
          </section>
          <section aria-label="Mascotas del día" className="flex min-w-48 flex-col gap-1.5 rounded-2xl border border-celeste-2 bg-white px-4 py-3 shadow-sm">
            <span className="text-sm font-bold">Mascotas del día</span>
            <p className="flex gap-4">
              <span>
                <span className="text-lg font-extrabold">{agenda.perros}</span>{" "}
                <span className="text-sm font-bold text-azul">{agenda.perros === 1 ? "perro" : "perros"}</span>
              </span>
              <span>
                <span className="text-lg font-extrabold">{agenda.gatos}</span>{" "}
                <span className="text-sm font-bold text-azul">{agenda.gatos === 1 ? "gato" : "gatos"}</span>
              </span>
            </p>
          </section>
        </div>

        <button
          type="button"
          onClick={copiarResumen}
          disabled={!hayReservas}
          title={hayReservas ? undefined : "No hay reservas este día"}
          className="min-h-11 rounded-lg border border-marino bg-white px-4 font-bold hover:bg-celeste focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:opacity-60"
        >
          Copiar resumen para WhatsApp
        </button>
      </div>

      <div aria-live="polite">
        {aviso && (
          <p role="status" className="mb-4 rounded-lg bg-exito-fondo px-3 py-2 text-sm font-semibold text-exito">
            {aviso}
          </p>
        )}
      </div>

      <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-label="Horas del día">
        {agenda.horas.map((h) => {
          const completa = h.ocupadas >= cupo;
          const libres = cupo - h.ocupadas;
          const estado = h.pasada
            ? "Ya pasó"
            : completa
              ? "Completa"
              : agenda.diaCompleto
                ? "Sin cupo: día completo"
                : `${libres} ${libres === 1 ? "cupo libre" : "cupos libres"}`;
          return (
            <li
              key={h.hora}
              aria-label={`${etiquetaHora(h.hora)}: ${h.ocupadas} de ${cupo} reservas, ${estado.toLowerCase()}`}
              className={`flex flex-col gap-2 rounded-2xl border p-4 ${
                h.pasada ? "border-celeste-2 bg-celeste/60 text-marino/70" : completa ? "border-azul bg-celeste-2" : "border-celeste-2 bg-white shadow-sm"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold">{etiquetaHora(h.hora)}</h2>
                <div className="flex items-center gap-2">
                  <span className="flex gap-1" aria-hidden>
                    {Array.from({ length: cupo }, (_, i) => (
                      <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < h.ocupadas ? "bg-marino" : "border border-azul bg-white"}`} />
                    ))}
                  </span>
                  <span className="text-sm font-extrabold">
                    {h.ocupadas}/{cupo}
                  </span>
                </div>
              </div>
              <p
                className={`self-start rounded-full px-2 py-0.5 text-xs font-bold ${
                  h.pasada ? "bg-white text-marino/70" : completa ? "bg-marino text-white" : "bg-celeste text-azul"
                }`}
              >
                {estado}
              </p>

              {h.reservas.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {h.reservas.map((r) => (
                    <li key={r.id} className="rounded-lg border border-celeste-2 bg-white p-2 text-sm">
                      <p className="font-extrabold">
                        {r.nombreMascota}{" "}
                        <span className="font-semibold text-azul">
                          · {textoEspecie[r.especie]} {textoSexo[r.sexo].toLowerCase()} · {textoEdad(r.edadAnios, r.edadMeses)}
                        </span>
                      </p>
                      <p>Dueño: {r.nombreDueno}</p>
                      <p className="flex flex-wrap items-center gap-2">
                        <span>{r.doctor.nombre}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.abono > 0 ? "bg-exito-fondo text-exito" : "bg-celeste text-azul"}`}>
                          {textoAbono(r.abono)}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              {!h.pasada && !completa && !agenda.diaCompleto && (
                <button
                  type="button"
                  onClick={() => {
                    setAviso(undefined);
                    setHoraAbierta(h.hora);
                  }}
                  disabled={doctores.length === 0}
                  className="mt-auto min-h-11 rounded-lg bg-marino px-4 font-bold text-white hover:bg-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:opacity-60"
                >
                  Reservar {etiquetaHora(h.hora)}
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {horaAbierta !== undefined && (
        <ModalReserva
          key={horaAbierta}
          fecha={agenda.fecha}
          hora={horaAbierta}
          sede={agenda.sede.nombre}
          doctores={doctores}
          alCerrar={(mensaje) => {
            setHoraAbierta(undefined);
            if (mensaje) setAviso(mensaje);
          }}
        />
      )}
    </>
  );
}

import { fechaLarga } from "@/lib/fechas";
import type { Agenda, Reserva } from "@/lib/reservas";
import { etiquetaHora } from "./formato";

/** "Felina", "Felino", "Canina", "Canino". */
function especieYSexo(r: Reserva): string {
  const base = r.especie === "GATO" ? "Felin" : "Canin";
  return base + (r.sexo === "HEMBRA" ? "a" : "o");
}

function tipoGrupo(reservas: Reserva[]): string {
  if (reservas.every((r) => r.especie === "GATO")) return "felinos";
  if (reservas.every((r) => r.especie === "PERRO")) return "caninos";
  return "mixto";
}

/** Quita los signos que WhatsApp usa para dar formato, para que un nombre no rompa el texto. */
function limpio(texto: string): string {
  return texto.replace(/[*_~`]/g, "").trim();
}

/**
 * Texto para pegar en WhatsApp con el horario de asistencia del día:
 * un grupo por hora con reservas, numeración corrida y las mascotas de un mismo dueño juntas.
 * No incluye doctor ni abono (va al grupo de clientes).
 */
export function resumenWhatsApp(agenda: Agenda): string {
  const fecha = fechaLarga(agenda.fecha);
  const lineas = [
    "*Horario de asistencia*",
    `*${fecha.charAt(0).toUpperCase()}${fecha.slice(1)}*`,
    `${limpio(agenda.sede.nombre)} · ${limpio(agenda.sede.direccion)}`,
  ];

  let numero = 0;
  let grupo = 0;
  for (const h of agenda.horas) {
    if (h.reservas.length === 0) continue;
    grupo += 1;
    lineas.push("", `*Grupo ${grupo} ${tipoGrupo(h.reservas)} · ${etiquetaHora(h.hora)} hrs*`);

    // Mascotas del mismo dueño juntas, en el orden en que aparece cada dueño.
    const porDueno = new Map<string, Reserva[]>();
    for (const r of h.reservas) {
      const clave = limpio(r.nombreDueno).toLowerCase();
      porDueno.set(clave, [...(porDueno.get(clave) ?? []), r]);
    }
    for (const mascotas of porDueno.values()) {
      const numeros = mascotas.map(() => ++numero);
      lineas.push("", `${numeros.join(",")}- ${limpio(mascotas[0].nombreDueno)}`);
      for (const m of mascotas) lineas.push(`${especieYSexo(m)} - ${limpio(m.nombreMascota)}`);
    }
  }

  if (grupo === 0) lineas.push("", "Sin reservas para este día.");
  return lineas.join("\n");
}

"use server";

import { refresh } from "next/cache";
import { apiFetch } from "@/lib/api";
import { mensajeDeError } from "@/lib/catalogos";
import type { Especie, Sexo } from "@/lib/reservas";
import { leerToken } from "@/lib/sesion";

export interface NuevaReserva {
  fecha: string;
  hora: number;
  doctorId: string;
  nombreDueno: string;
  nombreMascota: string;
  especie: Especie;
  sexo: Sexo;
  edadAnios: number;
  edadMeses: number;
  abono: number;
}

export interface ResultadoReserva {
  ok?: boolean;
  error?: string;
}

/** Crea una reserva. Todas las reglas (cupo, hora pasada, doctor de la jornada…) las valida la API. */
export async function crearReserva(datos: NuevaReserva): Promise<ResultadoReserva> {
  try {
    const res = await apiFetch("/reservas", { method: "POST", token: await leerToken(), body: JSON.stringify(datos) });
    if (!res.ok) {
      // Si la hora se llenó o pasó mientras se llenaba el formulario, la agenda se actualiza igual.
      if (res.status === 409 || res.status === 400) refresh();
      return { error: await mensajeDeError(res, "No se pudo guardar la reserva.") };
    }
  } catch {
    return { error: "No se pudo conectar con el servidor. Intenta de nuevo." };
  }
  refresh();
  return { ok: true };
}

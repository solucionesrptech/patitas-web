"use server";

import { refresh } from "next/cache";
import { apiFetch } from "@/lib/api";
import { mensajeDeError } from "@/lib/catalogos";
import { leerToken } from "@/lib/sesion";

export interface ResultadoJornada {
  ok?: string;
  error?: string;
}

const esFecha = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f);

/** Crea o reemplaza la jornada de una fecha. La API valida fecha, sede y doctores. */
export async function guardarJornada(fecha: string, sedeId: string, doctorIds: string[]): Promise<ResultadoJornada> {
  if (!esFecha(fecha)) return { error: "Fecha inválida." };
  if (!sedeId) return { error: "Elige una sede." };
  if (doctorIds.length === 0) return { error: "Elige al menos un doctor." };
  try {
    const res = await apiFetch(`/jornadas/${fecha}`, {
      method: "PUT",
      token: await leerToken(),
      body: JSON.stringify({ sedeId, doctorIds }),
    });
    if (!res.ok) return { error: await mensajeDeError(res, "No se pudo guardar la jornada.") };
  } catch {
    return { error: "No se pudo conectar con el servidor. Intenta de nuevo." };
  }
  refresh();
  return { ok: "Jornada guardada." };
}

export async function quitarJornada(fecha: string): Promise<ResultadoJornada> {
  if (!esFecha(fecha)) return { error: "Fecha inválida." };
  try {
    const res = await apiFetch(`/jornadas/${fecha}`, { method: "DELETE", token: await leerToken() });
    if (!res.ok) return { error: await mensajeDeError(res, "No se pudo quitar la jornada.") };
  } catch {
    return { error: "No se pudo conectar con el servidor. Intenta de nuevo." };
  }
  refresh();
  return { ok: "Jornada quitada." };
}

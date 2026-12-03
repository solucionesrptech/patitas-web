"use server";

import { refresh } from "next/cache";
import { apiFetch } from "@/lib/api";
import { mensajeDeError, type Entidad } from "@/lib/catalogos";
import { leerToken } from "@/lib/sesion";

export interface EstadoFormulario {
  ok?: string;
  error?: string;
  valores?: Record<string, string>;
}

const camposDe: Record<Entidad, string[]> = {
  sedes: ["nombre", "direccion"],
  doctores: ["nombre"],
};

const singular: Record<Entidad, string> = { sedes: "Sede", doctores: "Doctor" };
const campoActivo: Record<Entidad, "activa" | "activo"> = { sedes: "activa", doctores: "activo" };

/** Crea (id null) o edita un registro del catálogo. La API valida todo; aquí solo se traduce la respuesta. */
export async function guardarCatalogo(
  entidad: Entidad,
  id: string | null,
  _previo: EstadoFormulario | undefined,
  formData: FormData,
): Promise<EstadoFormulario> {
  const valores = Object.fromEntries(camposDe[entidad].map((c) => [c, String(formData.get(c) ?? "")]));
  const token = await leerToken();

  let res: Response;
  try {
    res = await apiFetch(id ? `/${entidad}/${id}` : `/${entidad}`, {
      method: id ? "PATCH" : "POST",
      token,
      body: JSON.stringify(valores),
    });
  } catch {
    return { error: "No se pudo conectar con el servidor. Intenta de nuevo.", valores };
  }

  if (!res.ok) return { error: await mensajeDeError(res, "No se pudo guardar."), valores };

  refresh();
  const genero = entidad === "sedes" ? "a" : "o";
  return { ok: `${singular[entidad]} ${id ? `actualizad${genero}` : `cread${genero}`}.` };
}

/** Activa o desactiva un registro (no se borra nunca). */
export async function cambiarEstadoCatalogo(entidad: Entidad, id: string, activo: boolean): Promise<EstadoFormulario> {
  const token = await leerToken();
  try {
    const res = await apiFetch(`/${entidad}/${id}`, {
      method: "PATCH",
      token,
      body: JSON.stringify({ [campoActivo[entidad]]: activo }),
    });
    if (!res.ok) return { error: await mensajeDeError(res, "No se pudo cambiar el estado.") };
  } catch {
    return { error: "No se pudo conectar con el servidor. Intenta de nuevo." };
  }
  refresh();
  return {};
}

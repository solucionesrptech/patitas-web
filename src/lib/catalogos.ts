import "server-only";
import { apiFetch } from "./api";
import { leerToken } from "./sesion";

export interface Sede {
  id: string;
  nombre: string;
  direccion: string;
  activa: boolean;
}

export interface Doctor {
  id: string;
  nombre: string;
  activo: boolean;
}

export type Entidad = "sedes" | "doctores";

/** Lista completa (activos e inactivos) de un catálogo, ordenada por la API. */
export async function listarCatalogo<T extends Sede | Doctor>(entidad: Entidad): Promise<T[]> {
  const token = await leerToken();
  const res = await apiFetch(`/${entidad}`, { token });
  if (!res.ok) throw new Error(`No se pudo cargar ${entidad} (${res.status})`);
  return (await res.json()) as T[];
}

/** Mensaje legible a partir de una respuesta de error de la API. */
export async function mensajeDeError(res: Response, porDefecto: string): Promise<string> {
  if (res.status === 401) return "Tu sesión expiró. Vuelve a iniciar sesión.";
  if (res.status === 403) return "No tienes permiso para esta acción.";
  try {
    const cuerpo = (await res.json()) as { message?: string | string[] };
    const msg = Array.isArray(cuerpo.message) ? cuerpo.message[0] : cuerpo.message;
    // Los errores de validación llegan como "campo: mensaje".
    if (msg) return msg.replace(/^\w+: /, "");
  } catch {
    /* cuerpo no JSON */
  }
  return porDefecto;
}

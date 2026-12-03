import "server-only";
import { apiFetch } from "./api";
import { leerToken } from "./sesion";

export interface Jornada {
  id: string;
  fecha: string;
  sede: { id: string; nombre: string; direccion: string; activa: boolean };
  doctores: { id: string; nombre: string; activo: boolean }[];
  reservasActivas: number;
}

export async function listarJornadas(desde: string, hasta: string): Promise<Jornada[]> {
  const token = await leerToken();
  const res = await apiFetch(`/jornadas?desde=${desde}&hasta=${hasta}`, { token });
  if (!res.ok) throw new Error(`No se pudieron cargar las jornadas (${res.status})`);
  return (await res.json()) as Jornada[];
}

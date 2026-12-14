import "server-only";
import { apiFetch } from "./api";
import { leerToken } from "./sesion";

export type Especie = "PERRO" | "GATO";
export type Sexo = "MACHO" | "HEMBRA";

export interface Reserva {
  id: string;
  hora: number;
  doctor: { id: string; nombre: string };
  nombreDueno: string;
  nombreMascota: string;
  especie: Especie;
  sexo: Sexo;
  edadAnios: number;
  edadMeses: number;
  abono: number;
}

export interface HoraAgenda {
  hora: number;
  ocupadas: number;
  pasada: boolean;
  reservas: Reserva[];
}

export interface Agenda {
  id: string;
  fecha: string;
  sede: { id: string; nombre: string; direccion: string; activa: boolean };
  doctores: { id: string; nombre: string; activo: boolean }[];
  cupoPorHora: number;
  /** Cupo diario (suma de todas las horas) y su ocupación, calculados por la API. */
  cupoPorDia: number;
  ocupadasDia: number;
  diaCompleto: boolean;
  /** Suma de abonos (CLP) de las reservas activas del día, calculada por la API. */
  totalAbonos: number;
  /** Reservas activas del día por especie, calculadas por la API. */
  perros: number;
  gatos: number;
  horas: HoraAgenda[];
}

/** Agenda del día, o null si ese día no tiene jornada. */
export async function obtenerAgenda(fecha: string): Promise<Agenda | null> {
  const res = await apiFetch(`/jornadas/${fecha}/agenda`, { token: await leerToken() });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`No se pudo cargar la agenda (${res.status})`);
  return (await res.json()) as Agenda;
}

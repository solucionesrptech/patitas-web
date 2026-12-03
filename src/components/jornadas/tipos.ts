export interface SedeOpcion {
  id: string;
  nombre: string;
  direccion: string;
}

export interface DoctorOpcion {
  id: string;
  nombre: string;
}

export interface JornadaDia {
  fecha: string;
  sede: { id: string; nombre: string; direccion: string; activa: boolean };
  doctores: { id: string; nombre: string; activo: boolean }[];
  reservasActivas?: number;
}

/** Clases de color por sede (literales para Tailwind). El color nunca es la única señal: va con la sigla. */
const ESTILOS_SEDE = [
  "bg-turquesa text-marino",
  "bg-morado text-white",
  "bg-azul text-white",
  "bg-marino text-white",
  "bg-celeste-2 text-marino ring-1 ring-inset ring-azul",
];

export function estiloSede(indice: number): string {
  return ESTILOS_SEDE[indice % ESTILOS_SEDE.length];
}

/** Sigla corta de la sede: iniciales si tiene varias palabras ("Viña del Mar" → "VDM"), si no las 3 primeras letras. */
export function siglaSede(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/);
  const sigla = palabras.length > 1 ? palabras.slice(0, 3).map((p) => p[0]).join("") : palabras[0].slice(0, 3);
  return sigla.toUpperCase();
}

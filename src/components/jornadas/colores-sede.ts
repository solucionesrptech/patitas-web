import { estiloSede, type JornadaDia, type SedeOpcion } from "./tipos";

/** Color estable por sede (primero las del catálogo, luego las que solo aparecen en jornadas) y leyenda del período. */
export function coloresSede(sedes: SedeOpcion[], jornadas: JornadaDia[]) {
  const orden = new Map<string, { nombre: string; direccion: string }>();
  for (const s of sedes) orden.set(s.id, s);
  for (const j of jornadas) if (!orden.has(j.sede.id)) orden.set(j.sede.id, j.sede);
  const indices = new Map([...orden.keys()].map((id, i) => [id, i]));
  const usadas = new Set(jornadas.map((j) => j.sede.id));
  return {
    estiloDe: (id: string) => estiloSede(indices.get(id) ?? 0),
    leyenda: [...orden.entries()].filter(([id]) => usadas.has(id)).map(([id, s]) => ({ id, ...s })),
  };
}

import { siglaSede } from "./tipos";

interface Props {
  leyenda: { id: string; nombre: string }[];
  estiloDe: (id: string) => string;
  nota: string;
}

/** Leyenda de siglas/colores de sede, "hoy" y qué significa el número del día. */
export function LeyendaSedes({ leyenda, estiloDe, nota }: Props) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="font-bold">Sedes en este período:</span>
      {leyenda.length === 0 && <span className="text-azul">todavía no hay jornadas.</span>}
      {leyenda.map((s) => (
        <span key={s.id} className="flex items-center gap-1.5">
          <span className={`rounded px-1.5 py-0.5 text-xs font-extrabold ${estiloDe(s.id)}`}>{siglaSede(s.nombre)}</span>
          {s.nombre}
        </span>
      ))}
      <span className="flex items-center gap-1.5 text-azul">
        <span className="inline-block h-4 w-4 rounded ring-2 ring-marino" aria-hidden /> Hoy
      </span>
      <span className="text-azul">{nota}</span>
    </div>
  );
}

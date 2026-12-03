import { diaSemana, diasDelMes, fechaDe, fechaLarga, nombreMes } from "@/lib/fechas";
import { siglaSede, type JornadaDia } from "./tipos";

/** Qué muestra un día con jornada: texto corto visible (tras la sigla) y descripción para lectores de pantalla. */
export type DetalleJornada = (j: JornadaDia) => { corto: string; largo: string };

const DIAS = ["L", "M", "M", "J", "V", "S", "D"];
const DIAS_LARGOS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

interface Props {
  mes: string;
  hoy: string;
  jornadas: Map<string, JornadaDia>;
  estiloDe: (sedeId: string) => string;
  alElegir: (fecha: string) => void;
  /** Si el día se puede elegir (por defecto: hoy o futuro). */
  habilitado?: (fecha: string, jornada: JornadaDia | undefined) => boolean;
  /** Por defecto: cantidad de doctores. */
  detalle?: DetalleJornada;
  /** Texto para días sin jornada que no se pueden elegir. */
  sinJornada?: string;
}

const detalleDoctores: DetalleJornada = (j) => ({
  corto: String(j.doctores.length),
  largo: `con ${j.doctores.length} ${j.doctores.length === 1 ? "doctor" : "doctores"}`,
});

/** Un mes del calendario de jornadas. Días pasados deshabilitados; hoy resaltado. */
export function MesCalendario({ mes, hoy, jornadas, estiloDe, alElegir, habilitado, detalle = detalleDoctores, sinJornada = "sin jornada" }: Props) {
  const dias = diasDelMes(mes);
  const vacios = diaSemana(fechaDe(mes, 1));
  const titulo = nombreMes(mes);

  return (
    <section aria-label={titulo} className="rounded-2xl border border-celeste-2 bg-white p-3 shadow-sm">
      <h2 className="mb-2 text-center font-extrabold first-letter:uppercase">{titulo}</h2>
      <div className="grid grid-cols-7 gap-1 text-center">
        {DIAS.map((d, i) => (
          <abbr key={i} title={DIAS_LARGOS[i]} className="text-xs font-bold text-azul no-underline">
            {d}
          </abbr>
        ))}
        {Array.from({ length: vacios }, (_, i) => (
          <span key={`v${i}`} aria-hidden />
        ))}
        {Array.from({ length: dias }, (_, i) => {
          const fecha = fechaDe(mes, i + 1);
          const jornada = jornadas.get(fecha);
          const pasado = fecha < hoy;
          const esHoy = fecha === hoy;
          const activo = habilitado ? habilitado(fecha, jornada) : !pasado;
          const info = jornada ? detalle(jornada) : undefined;
          const etiqueta = `${fechaLarga(fecha)}${esHoy ? " (hoy)" : ""}${
            jornada ? `: jornada en ${jornada.sede.nombre} ${info!.largo}` : pasado ? ": día pasado" : `: ${sinJornada}`
          }`;
          return (
            <button
              key={fecha}
              type="button"
              disabled={!activo}
              onClick={() => alElegir(fecha)}
              aria-label={etiqueta}
              title={etiqueta}
              data-fecha={fecha}
              className={[
                "flex min-h-11 flex-col items-center justify-center rounded-lg text-sm font-bold leading-none transition",
                "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-azul",
                !activo ? "cursor-not-allowed text-marino/35" : "hover:ring-2 hover:ring-turquesa",
                jornada && !pasado ? estiloDe(jornada.sede.id) : jornada ? "bg-celeste" : "",
                esHoy ? "ring-2 ring-marino" : "",
              ].join(" ")}
            >
              <span>{i + 1}</span>
              {jornada && (
                <span className="mt-0.5 text-[10px] font-extrabold tracking-tight" aria-hidden>
                  {siglaSede(jornada.sede.nombre)}·{info!.corto}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

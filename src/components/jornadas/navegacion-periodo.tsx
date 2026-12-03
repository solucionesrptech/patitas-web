import Link from "next/link";
import { nombreMes, sumarMeses } from "@/lib/fechas";

const MESES = 12;
const enlace =
  "inline-flex min-h-11 items-center rounded-lg border border-marino px-3 text-sm font-bold hover:bg-white focus-visible:outline-2 focus-visible:outline-azul";

/** Avanzar/retroceder de a 12 meses, nunca antes del mes actual. */
export function NavegacionPeriodo({ base, desde, mesActual }: { base: string; desde: string; mesActual: string }) {
  const hasta = sumarMeses(desde, MESES - 1);
  const anterior = sumarMeses(desde, -MESES) < mesActual ? mesActual : sumarMeses(desde, -MESES);
  return (
    <nav aria-label="Período" className="flex flex-wrap items-center gap-2">
      {desde > mesActual && (
        <Link href={anterior === mesActual ? base : `${base}?desde=${anterior}`} className={enlace}>
          ← 12 meses anteriores
        </Link>
      )}
      <span className="inline-block text-sm font-bold first-letter:uppercase">
        {nombreMes(desde)} – {nombreMes(hasta)}
      </span>
      <Link href={`${base}?desde=${sumarMeses(desde, MESES)}`} className={enlace}>
        12 meses siguientes →
      </Link>
    </nav>
  );
}

/** Mes inicial pedido (?desde=YYYY-MM) acotado al mes actual, y los 12 meses del período. */
export function periodo(pedido: string | undefined, mesActual: string, esMes: (v: unknown) => v is string) {
  const desde = esMes(pedido) && pedido > mesActual ? pedido : mesActual;
  const meses = Array.from({ length: MESES }, (_, i) => sumarMeses(desde, i));
  return { desde, meses, hasta: meses[MESES - 1] };
}

/**
 * Fechas de calendario como texto 'YYYY-MM-DD' (sin hora ni zona) y meses como 'YYYY-MM'.
 * "Hoy" siempre se calcula en America/Santiago. Se usa en servidor y cliente.
 */
export const ZONA = "America/Santiago";

export function hoySantiago(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

const dosDigitos = (n: number) => String(n).padStart(2, "0");

/** 'YYYY-MM' desplazado n meses. */
export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${dosDigitos((total % 12) + 1)}`;
}

export function diasDelMes(mes: string): number {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

/** Día de la semana con lunes = 0 … domingo = 6. */
export function diaSemana(fecha: string): number {
  return (new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function fechaDe(mes: string, dia: number): string {
  return `${mes}-${dosDigitos(dia)}`;
}

/** Último día del mes 'YYYY-MM' como fecha. */
export function finDeMes(mes: string): string {
  return fechaDe(mes, diasDelMes(mes));
}

/** "martes 15 de diciembre de 2026". */
export function fechaLarga(fecha: string): string {
  return new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(`${fecha}T00:00:00Z`),
  );
}

/** "diciembre 2026". */
export function nombreMes(mes: string): string {
  return new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${mes}-01T00:00:00Z`));
}

export const esMes = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

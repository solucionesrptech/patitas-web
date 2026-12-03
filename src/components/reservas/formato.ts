const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

/** 15000 → "$15.000". */
export function montoCLP(monto: number): string {
  return clp.format(monto);
}

/** "Abono $15.000" o "Sin abono". */
export function textoAbono(monto: number): string {
  return monto > 0 ? `Abono ${montoCLP(monto)}` : "Sin abono";
}

/** "2 años y 3 meses", "6 meses", "1 año". */
export function textoEdad(anios: number, meses: number): string {
  const a = anios > 0 ? `${anios} ${anios === 1 ? "año" : "años"}` : "";
  const m = meses > 0 ? `${meses} ${meses === 1 ? "mes" : "meses"}` : "";
  if (a && m) return `${a} y ${m}`;
  return a || m || "menos de 1 mes";
}

export const etiquetaHora = (hora: number) => `${String(hora).padStart(2, "0")}:00`;
export const textoEspecie = { PERRO: "Perro", GATO: "Gato" } as const;
export const textoSexo = { MACHO: "Macho", HEMBRA: "Hembra" } as const;

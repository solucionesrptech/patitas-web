/** Definición de un campo de texto de un catálogo (sedes, doctores). */
export interface CampoCatalogo {
  nombre: string;
  etiqueta: string;
  max: number;
  ejemplo?: string;
}

export interface RegistroCatalogo {
  id: string;
  nombre: string;
  activo: boolean;
  valores: Record<string, string>;
  detalle?: string;
}

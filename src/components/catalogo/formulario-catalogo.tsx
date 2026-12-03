"use client";

import { useActionState, useEffect, useId } from "react";
import { guardarCatalogo } from "@/app/(panel)/configuracion/acciones-catalogos";
import type { Entidad } from "@/lib/catalogos";
import type { CampoCatalogo } from "./tipos";

interface Props {
  entidad: Entidad;
  campos: CampoCatalogo[];
  /** Si viene, el formulario edita ese registro; si no, crea uno nuevo. */
  id?: string;
  inicial?: Record<string, string>;
  textoBoton: string;
  alCancelar?: () => void;
  alGuardar?: () => void;
}

export function FormularioCatalogo({ entidad, campos, id, inicial, textoBoton, alCancelar, alGuardar }: Props) {
  const [estado, accion, enviando] = useActionState(guardarCatalogo.bind(null, entidad, id ?? null), undefined);
  const prefijo = useId();

  useEffect(() => {
    if (estado?.ok) alGuardar?.();
  }, [estado, alGuardar]);

  const valores = estado?.valores ?? inicial ?? {};

  return (
    <form action={accion} className="flex flex-col gap-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        {campos.map((campo) => (
          <div key={campo.nombre} className="flex flex-col gap-1">
            <label htmlFor={`${prefijo}-${campo.nombre}`} className="text-sm font-bold">
              {campo.etiqueta}
            </label>
            <input
              id={`${prefijo}-${campo.nombre}`}
              name={campo.nombre}
              required
              maxLength={campo.max}
              placeholder={campo.ejemplo}
              defaultValue={valores[campo.nombre]}
              key={`${campo.nombre}-${estado?.ok ?? ""}-${estado?.error ?? ""}`}
              className="min-h-11 rounded-lg border border-celeste-2 bg-white px-3 placeholder:text-azul/60 focus-visible:outline-2 focus-visible:outline-azul"
            />
          </div>
        ))}
      </div>

      {estado?.error && (
        <p role="alert" className="rounded-lg bg-error-fondo px-3 py-2 text-sm font-semibold text-error">
          {estado.error}
        </p>
      )}
      {estado?.ok && !id && (
        <p role="status" className="rounded-lg bg-exito-fondo px-3 py-2 text-sm font-semibold text-exito">
          {estado.ok}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={enviando}
          className="min-h-11 rounded-lg bg-marino px-4 font-bold text-white hover:bg-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:opacity-60"
        >
          {enviando ? "Guardando…" : textoBoton}
        </button>
        {alCancelar && (
          <button
            type="button"
            onClick={alCancelar}
            className="min-h-11 rounded-lg border border-marino px-4 font-bold hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

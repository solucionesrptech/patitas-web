"use client";

import { useCallback, useState, useTransition } from "react";
import { cambiarEstadoCatalogo } from "@/app/(panel)/configuracion/acciones-catalogos";
import type { Entidad } from "@/lib/catalogos";
import { FormularioCatalogo } from "./formulario-catalogo";
import type { CampoCatalogo, RegistroCatalogo } from "./tipos";

interface Props {
  entidad: Entidad;
  campos: CampoCatalogo[];
  registro: RegistroCatalogo;
  etiquetaInactivo: string;
}

export function FilaCatalogo({ entidad, campos, registro, etiquetaInactivo }: Props) {
  const [editando, setEditando] = useState(false);
  const [error, setError] = useState<string>();
  const [pendiente, iniciar] = useTransition();
  const cerrar = useCallback(() => setEditando(false), []);

  function cambiarEstado() {
    setError(undefined);
    iniciar(async () => {
      const r = await cambiarEstadoCatalogo(entidad, registro.id, !registro.activo);
      if (r.error) setError(r.error);
    });
  }

  if (editando) {
    return (
      <li className="rounded-xl border-2 border-turquesa bg-white p-4">
        <p className="mb-3 text-sm font-bold">Editando “{registro.nombre}”</p>
        <FormularioCatalogo
          entidad={entidad}
          campos={campos}
          id={registro.id}
          inicial={registro.valores}
          textoBoton="Guardar cambios"
          alCancelar={cerrar}
          alGuardar={cerrar}
        />
      </li>
    );
  }

  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border border-celeste-2 p-4 sm:flex-row sm:items-center sm:justify-between ${
        registro.activo ? "bg-white" : "bg-celeste"
      }`}
    >
      <div className="min-w-0">
        <p className="font-extrabold">
          {registro.nombre}
          {!registro.activo && (
            <span className="ml-2 rounded-full bg-celeste-2 px-2 py-0.5 align-middle text-xs font-bold text-azul">
              {etiquetaInactivo}
            </span>
          )}
        </p>
        {registro.detalle && <p className="text-sm text-azul">{registro.detalle}</p>}
        {error && (
          <p role="alert" className="mt-1 text-sm font-semibold text-error">
            {error}
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => setEditando(true)}
          aria-label={`Editar ${registro.nombre}`}
          className="min-h-11 rounded-lg border border-marino px-3 text-sm font-bold hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul"
        >
          Editar
        </button>
        <button
          type="button"
          onClick={cambiarEstado}
          disabled={pendiente}
          aria-label={`${registro.activo ? "Desactivar" : "Activar"} ${registro.nombre}`}
          className="min-h-11 rounded-lg border border-azul px-3 text-sm font-bold text-azul hover:bg-celeste focus-visible:outline-2 focus-visible:outline-azul disabled:opacity-60"
        >
          {pendiente ? "…" : registro.activo ? "Desactivar" : "Activar"}
        </button>
      </div>
    </li>
  );
}

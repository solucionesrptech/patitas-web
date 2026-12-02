"use client";

import { useActionState } from "react";
import { iniciarSesion } from "@/app/acciones-sesion";

export function FormularioLogin() {
  const [estado, accion, enviando] = useActionState(iniciarSesion, undefined);

  return (
    <form action={accion} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="usuario" className="text-sm font-bold">
          Usuario
        </label>
        <input
          id="usuario"
          name="usuario"
          autoComplete="username"
          required
          defaultValue={estado?.usuario}
          className="min-h-11 rounded-lg border border-celeste-2 bg-white px-3 focus-visible:outline-2 focus-visible:outline-azul"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-bold">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="min-h-11 rounded-lg border border-celeste-2 bg-white px-3 focus-visible:outline-2 focus-visible:outline-azul"
        />
      </div>

      {estado?.error && (
        <p role="alert" className="rounded-lg bg-error-fondo px-3 py-2 text-sm font-semibold text-error">
          {estado.error}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="min-h-11 rounded-lg bg-marino px-4 font-bold text-white hover:bg-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:opacity-60"
      >
        {enviando ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}

import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { apiFetch } from "./api";
import { leerToken } from "./sesion";

export type Rol = "SUPERUSUARIO" | "ADMINISTRADORA";

export interface Usuario {
  id: string;
  nombre: string;
  usuario: string;
  rol: Rol;
}

/** Panel de inicio de cada rol. */
export function panelDe(rol: Rol) {
  return rol === "SUPERUSUARIO" ? "/configuracion" : "/reservas";
}

/** Usuario actual según la API, o null si no hay sesión válida. Una llamada por solicitud. */
export const obtenerUsuario = cache(async (): Promise<Usuario | null> => {
  const token = await leerToken();
  if (!token) return null;
  const res = await apiFetch("/auth/me", { token });
  if (!res.ok) return null;
  return (await res.json()) as Usuario;
});

/**
 * Exige sesión y, si se indica, uno de los roles permitidos.
 * Sin sesión → /login. Con un rol no permitido → su propio panel.
 * La API vuelve a validar el rol en cada endpoint: esto solo decide qué pantalla mostrar.
 */
export async function exigirUsuario(rolesPermitidos?: Rol[]): Promise<Usuario> {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/login");
  if (rolesPermitidos && !rolesPermitidos.includes(usuario.rol)) redirect(panelDe(usuario.rol));
  return usuario;
}
